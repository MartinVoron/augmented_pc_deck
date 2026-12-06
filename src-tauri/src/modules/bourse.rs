//! Cours : prix et variation du jour de valeurs boursières et de cryptomonnaies,
//! lus sur Yahoo Finance (gratuit, sans clé d'API).
//!
//! Un symbole est lu à la fois ; un symbole en erreur ne bloque pas les autres.

use serde::de::IgnoredAny;
use serde::{Deserialize, Serialize};
use tokio::task::JoinSet;

use crate::error::{AppError, AppResult};
use crate::http::{client, network_error};

const CHART_API: &str = "https://query1.finance.yahoo.com/v8/finance/chart";

/// Nombre de symboles lus par appel.
const MAX_SYMBOLS: usize = 10;

/// Longueur maximale d'un symbole (`BTC-USD`, `^FCHI`…).
const MAX_SYMBOL_LENGTH: usize = 20;

/// Le cours d'un symbole. Sans `price`, `error` dit pourquoi.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Quote {
    pub symbol: String,
    /// Nom court donné par le service (« Apple Inc. »…), vide si inconnu.
    pub name: String,
    pub price: Option<f64>,
    /// Variation depuis la clôture précédente, en %.
    pub change_percent: Option<f64>,
    /// Devise du cours (« USD », « EUR »…).
    pub currency: String,
    pub error: Option<String>,
}

#[derive(Deserialize)]
struct ChartResponse {
    chart: Chart,
}

#[derive(Deserialize)]
struct Chart {
    #[serde(default)]
    result: Option<Vec<ChartResult>>,
    /// Présent (quel que soit son contenu) quand le symbole est inconnu.
    #[serde(default)]
    error: Option<IgnoredAny>,
}

#[derive(Deserialize)]
struct ChartResult {
    meta: Meta,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Meta {
    #[serde(default)]
    currency: Option<String>,
    #[serde(default)]
    short_name: Option<String>,
    #[serde(default)]
    regular_market_price: Option<f64>,
    #[serde(default)]
    chart_previous_close: Option<f64>,
}

/// Vérifie un symbole : lettres, chiffres, `.`, `-`, `=`, `^`, sans espace.
fn check_symbol(symbol: &str) -> AppResult<()> {
    let valid = !symbol.is_empty()
        && symbol.len() <= MAX_SYMBOL_LENGTH
        && symbol.chars().any(|c| c.is_ascii_alphanumeric())
        && symbol
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '=' | '^'));
    if valid {
        Ok(())
    } else {
        Err(AppError::InvalidInput(format!(
            "symbole incorrect : {symbol}"
        )))
    }
}

/// Transforme la réponse du service en cours. Renvoie une erreur lisible si le symbole
/// est inconnu ou si la réponse ne contient pas de prix.
fn to_quote(symbol: &str, response: ChartResponse) -> AppResult<Quote> {
    if response.chart.error.is_some() {
        return Err(AppError::NotFound(format!("le symbole {symbol}")));
    }
    let meta = response
        .chart
        .result
        .and_then(|results| results.into_iter().next())
        .map(|r| r.meta)
        .ok_or_else(|| AppError::NotFound(format!("le symbole {symbol}")))?;
    let price = meta
        .regular_market_price
        .ok_or_else(|| AppError::Other("pas de cours disponible".into()))?;
    let change_percent = meta
        .chart_previous_close
        .filter(|previous| *previous > 0.0)
        .map(|previous| (price - previous) / previous * 100.0);
    Ok(Quote {
        symbol: symbol.to_string(),
        name: meta.short_name.unwrap_or_default(),
        price: Some(price),
        change_percent,
        currency: meta.currency.unwrap_or_default(),
        error: None,
    })
}

async fn fetch(symbol: &str) -> AppResult<Quote> {
    let url = format!("{CHART_API}/{symbol}");
    let response = client()
        .get(&url)
        .query(&[("range", "1d"), ("interval", "1d")])
        .send()
        .await
        .map_err(|e| network_error("Le service de cours", e))?;
    // Le service renvoie aussi un corps lisible pour un symbole inconnu (erreur 404) :
    // on lit le corps avant de regarder le code de réponse.
    let body: ChartResponse = response
        .json()
        .await
        .map_err(|e| network_error("Le service de cours", e))?;
    to_quote(symbol, body)
}

/// Lit un symbole ; une erreur devient le champ `error` du résultat.
async fn read_quote(symbol: String) -> Quote {
    match fetch(&symbol).await {
        Ok(quote) => quote,
        Err(error) => Quote {
            symbol,
            name: String::new(),
            price: None,
            change_percent: None,
            currency: String::new(),
            error: Some(error.to_string()),
        },
    }
}

/// Cours de plusieurs symboles, dans l'ordre demandé.
#[tauri::command]
pub async fn bourse_quotes(symbols: Vec<String>) -> AppResult<Vec<Quote>> {
    if symbols.len() > MAX_SYMBOLS {
        return Err(AppError::InvalidInput(format!(
            "{MAX_SYMBOLS} symboles au plus"
        )));
    }
    for symbol in &symbols {
        check_symbol(symbol)?;
    }
    let mut tasks = JoinSet::new();
    for (index, symbol) in symbols.into_iter().enumerate() {
        tasks.spawn(async move { (index, read_quote(symbol).await) });
    }
    let mut quotes = Vec::new();
    while let Some(joined) = tasks.join_next().await {
        if let Ok(pair) = joined {
            quotes.push(pair);
        }
    }
    quotes.sort_by_key(|(index, _)| *index);
    Ok(quotes.into_iter().map(|(_, quote)| quote).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_a_quote_with_its_change() {
        let response: ChartResponse = serde_json::from_str(
            r#"{"chart":{"result":[{"meta":{"currency":"USD","symbol":"AAPL",
                "shortName":"Apple Inc.","regularMarketPrice":110.0,"chartPreviousClose":100.0}}],
                "error":null}}"#,
        )
        .unwrap();
        let quote = to_quote("AAPL", response).unwrap();
        assert_eq!(quote.name, "Apple Inc.");
        assert_eq!(quote.price, Some(110.0));
        assert!((quote.change_percent.unwrap() - 10.0).abs() < 1e-9);
        assert_eq!(quote.currency, "USD");
    }

    #[test]
    fn an_unknown_symbol_is_an_error() {
        let response: ChartResponse = serde_json::from_str(
            r#"{"chart":{"result":null,"error":{"code":"Not Found",
                "description":"No data found, symbol may be delisted"}}}"#,
        )
        .unwrap();
        let error = to_quote("XXXX", response).unwrap_err();
        assert_eq!(error.to_string(), "le symbole XXXX est introuvable");
    }

    #[test]
    fn a_quote_without_previous_close_has_no_change() {
        let response: ChartResponse =
            serde_json::from_str(r#"{"chart":{"result":[{"meta":{"regularMarketPrice":2.5}}]}}"#)
                .unwrap();
        let quote = to_quote("ABC", response).unwrap();
        assert_eq!(quote.price, Some(2.5));
        assert_eq!(quote.change_percent, None);
        assert_eq!(quote.name, "");
    }

    #[test]
    fn accepts_stock_and_crypto_symbols_only() {
        assert!(check_symbol("AAPL").is_ok());
        assert!(check_symbol("BTC-USD").is_ok());
        assert!(check_symbol("^FCHI").is_ok());
        assert!(check_symbol("").is_err());
        assert!(check_symbol("A B").is_err());
        assert!(check_symbol("../etc").is_err());
        assert!(check_symbol(".").is_err());
        assert!(check_symbol("..").is_err());
    }
}
