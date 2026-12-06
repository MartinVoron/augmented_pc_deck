//! Flux RSS et Atom : titres des derniers articles de chaque site favori (sans compte ni clé).
//!
//! Chaque flux est lu en parallèle. Un flux en erreur ne bloque pas les autres : son
//! message part avec lui, pour qu'il s'affiche sur sa ligne.

use quick_xml::escape::unescape;
use quick_xml::events::{BytesStart, Event};
use quick_xml::{Reader, XmlVersion};
use std::sync::OnceLock;
use std::time::Duration;

use reqwest::redirect::Policy;
use serde::Serialize;
use tokio::task::JoinSet;

use crate::error::{AppError, AppResult};
use crate::http::network_error;

/// Nombre de flux lus à la fois pour une tuile.
const MAX_FEEDS: usize = 10;

/// Nombre d'articles gardés par flux.
const MAX_ITEMS: usize = 10;

/// Taille maximale d'un flux, en octets : au-delà, on renonce.
const MAX_BYTES: usize = 2 * 1024 * 1024;

/// Redirections suivies au plus pour un flux.
const MAX_REDIRECTS: usize = 5;

/// Délai maximal d'un flux : la tuile affiche une erreur plutôt que d'attendre.
const TIMEOUT: Duration = Duration::from_secs(15);

/// Client dédié aux flux : il ne suit que des redirections vers https, sinon la règle
/// « https seulement » serait contournée. Le client partagé de `http.rs` n'a pas cette limite.
fn feed_client() -> &'static reqwest::Client {
    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .user_agent(concat!("augmented-pc-deck/", env!("CARGO_PKG_VERSION")))
            .timeout(TIMEOUT)
            .redirect(Policy::custom(|attempt| {
                if attempt.previous().len() >= MAX_REDIRECTS {
                    attempt.error("trop de redirections")
                } else if attempt.url().scheme() != "https" {
                    attempt.error("redirection vers une adresse non https")
                } else {
                    attempt.follow()
                }
            }))
            .build()
            .expect("impossible de préparer le client des flux")
    })
}

/// Un article d'un flux.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FeedItem {
    pub title: String,
    /// Adresse de l'article (peut être vide si le flux n'en donne pas).
    pub link: String,
    /// Date telle qu'écrite dans le flux (RFC 822 en RSS, RFC 3339 en Atom).
    pub published: Option<String>,
}

/// Résultat de la lecture d'un flux.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Feed {
    /// Adresse demandée.
    pub url: String,
    /// Nom du site, ou son adresse à défaut.
    pub title: String,
    pub items: Vec<FeedItem>,
    /// Pourquoi le flux n'a pas pu être lu.
    pub error: Option<String>,
}

/// Lit les derniers articles de chaque flux, dans l'ordre demandé.
#[tauri::command]
pub async fn rss_fetch(urls: Vec<String>) -> AppResult<Vec<Feed>> {
    let urls: Vec<String> = urls.into_iter().take(MAX_FEEDS).collect();
    let mut tasks = JoinSet::new();
    for (index, url) in urls.iter().cloned().enumerate() {
        tasks.spawn(async move { (index, read_feed(url).await) });
    }
    let mut feeds: Vec<(usize, Feed)> = Vec::with_capacity(urls.len());
    while let Some(joined) = tasks.join_next().await {
        if let Ok(pair) = joined {
            feeds.push(pair);
        }
    }
    feeds.sort_by_key(|(index, _)| *index);
    Ok(feeds.into_iter().map(|(_, feed)| feed).collect())
}

/// Lit un flux ; une erreur devient le champ `error` du résultat.
async fn read_feed(url: String) -> Feed {
    match fetch(&url).await {
        Ok(feed) => feed,
        Err(error) => Feed {
            title: host_of(&url),
            url,
            items: Vec::new(),
            error: Some(error.to_string()),
        },
    }
}

async fn fetch(url: &str) -> AppResult<Feed> {
    let parsed = url::Url::parse(url)
        .ok()
        .filter(|u| u.scheme() == "https")
        .ok_or_else(|| AppError::InvalidInput(format!("adresse refusée : {url}")))?;
    let mut response = feed_client()
        .get(parsed)
        .send()
        .await
        .map_err(|e| network_error("Le flux", e))?;
    let status = response.status();
    if !status.is_success() {
        return Err(AppError::Other(format!(
            "le site répond {}",
            status.as_u16()
        )));
    }
    if response
        .content_length()
        .is_some_and(|length| length > MAX_BYTES as u64)
    {
        return Err(AppError::Other("le flux est trop volumineux".into()));
    }
    // Lecture par morceaux : la limite s'applique pendant le téléchargement, même sans
    // `Content-Length` (transfert fragmenté).
    let mut body: Vec<u8> = Vec::new();
    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|e| network_error("Le flux", e))?
    {
        if body.len() + chunk.len() > MAX_BYTES {
            return Err(AppError::Other("le flux est trop volumineux".into()));
        }
        body.extend_from_slice(&chunk);
    }
    let text = String::from_utf8_lossy(&body);
    parse_feed(url, &text)
}

/// Quelle balise de texte on lit en ce moment.
#[derive(Clone, Copy, PartialEq)]
enum Field {
    FeedTitle,
    ItemTitle,
    ItemLink,
    ItemDate,
}

#[derive(Default)]
struct Partial {
    title: String,
    link: String,
    published: Option<String>,
}

/// Lit un flux RSS 2.0, RSS 1.0 (RDF) ou Atom.
pub fn parse_feed(url: &str, xml: &str) -> AppResult<Feed> {
    let mut reader = Reader::from_str(xml);
    // Pas de `trim_text` : les morceaux de texte se coupent aux entités (`&amp;`).
    // Les espaces en bord sont retirés à la fin de chaque champ.
    reader.config_mut().trim_text(false);

    let mut stack: Vec<String> = Vec::new();
    let mut root_seen = false;
    let mut feed_title: Option<String> = None;
    let mut item: Option<Partial> = None;
    let mut items: Vec<FeedItem> = Vec::new();
    let mut field: Option<Field> = None;
    let mut text = String::new();

    loop {
        let event = reader.read_event().map_err(|_| illisible())?;
        match event {
            Event::Start(start) => {
                open(
                    &start,
                    &stack,
                    &mut item,
                    &mut field,
                    &mut text,
                    &mut root_seen,
                );
                stack.push(local(&start));
            }
            Event::Empty(start) => {
                open(
                    &start,
                    &stack,
                    &mut item,
                    &mut field,
                    &mut text,
                    &mut root_seen,
                );
                // Balise vide : rien à lire, et l'attente de fin ne vient pas.
                field = None;
                text.clear();
            }
            Event::Text(raw) => {
                if field.is_some() {
                    let content = raw.xml10_content();
                    text.push_str(&unescape(&content).map_err(|_| illisible())?);
                }
            }
            Event::GeneralRef(raw) => {
                if field.is_some() {
                    let entity = format!("&{};", raw.into_inner());
                    text.push_str(&unescape(&entity).map_err(|_| illisible())?);
                }
            }
            Event::CData(raw) => {
                if field.is_some() {
                    text.push_str(&raw.into_inner());
                }
            }
            Event::End(end) => {
                let name = end.local_name().into_inner().to_string();
                stack.pop();
                if let Some(done) = field.take() {
                    let value = std::mem::take(&mut text).trim().to_string();
                    match (done, item.as_mut()) {
                        (Field::FeedTitle, _) => feed_title = Some(value),
                        (Field::ItemTitle, Some(part)) => part.title = value,
                        (Field::ItemLink, Some(part)) if part.link.is_empty() => part.link = value,
                        (Field::ItemDate, Some(part)) => part.published = Some(value),
                        _ => {}
                    }
                }
                if name == "item" || name == "entry" {
                    if let Some(part) = item.take() {
                        if !part.title.is_empty() {
                            items.push(FeedItem {
                                title: part.title,
                                link: part.link,
                                published: part.published.filter(|d| !d.is_empty()),
                            });
                        }
                    }
                }
            }
            Event::Eof => break,
            _ => {}
        }
    }

    if !root_seen {
        return Err(AppError::Other("ce n'est pas un flux RSS ou Atom".into()));
    }
    items.truncate(MAX_ITEMS);
    Ok(Feed {
        url: url.to_string(),
        title: feed_title
            .filter(|t| !t.is_empty())
            .unwrap_or_else(|| host_of(url)),
        items,
        error: None,
    })
}

/// Traite une balise ouvrante (ou vide) : début d'article, lien Atom, ou texte à lire.
fn open(
    start: &BytesStart,
    stack: &[String],
    item: &mut Option<Partial>,
    field: &mut Option<Field>,
    text: &mut String,
    root_seen: &mut bool,
) {
    let name = local(start);
    if matches!(name.as_str(), "rss" | "feed" | "RDF") {
        *root_seen = true;
    }
    let in_item = item.is_some();
    match name.as_str() {
        "item" | "entry" => {
            *item = Some(Partial::default());
            *field = None;
        }
        "link" if in_item => {
            // Atom : l'adresse est dans l'attribut `href` (lien « alternate » ou sans rel).
            if let Some(href) = attribute(start, "href") {
                let rel = attribute(start, "rel");
                if rel.as_deref().map_or(true, |r| r == "alternate") {
                    if let Some(part) = item.as_mut() {
                        part.link = href;
                    }
                }
            }
            *field = Some(Field::ItemLink);
            text.clear();
        }
        "title" => {
            let parent = stack.last().map(String::as_str).unwrap_or("");
            *field = if in_item {
                Some(Field::ItemTitle)
            } else if matches!(parent, "channel" | "feed") {
                Some(Field::FeedTitle)
            } else {
                None
            };
            text.clear();
        }
        "pubDate" | "published" | "updated" if in_item => {
            *field = Some(Field::ItemDate);
            text.clear();
        }
        _ => {}
    }
}

fn local(start: &BytesStart) -> String {
    start.local_name().into_inner().to_string()
}

/// Valeur d'un attribut, décodée.
fn attribute(start: &BytesStart, key: &str) -> Option<String> {
    start
        .attributes()
        .flatten()
        .find(|a| a.key.local_name().into_inner() == key)
        .and_then(|a| {
            a.normalized_value(XmlVersion::Implicit1_0)
                .ok()
                .map(|v| v.into_owned())
        })
        .map(|v| v.trim().to_string())
}

/// Nom du site d'après son adresse, à défaut de titre.
fn host_of(url: &str) -> String {
    url::Url::parse(url)
        .ok()
        .and_then(|u| u.host_str().map(str::to_string))
        .unwrap_or_else(|| url.to_string())
}

fn illisible() -> AppError {
    AppError::Other("flux illisible".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    const RSS: &str = r#"<?xml version="1.0"?>
<rss version="2.0"><channel>
  <title>Le Journal &amp; co</title>
  <link>https://exemple.fr</link>
  <item>
    <title>Premier titre</title>
    <link>https://exemple.fr/1</link>
    <pubDate>Tue, 02 Dec 2026 10:00:00 GMT</pubDate>
  </item>
  <item><title><![CDATA[Deuxième <b>titre</b>]]></title><link>https://exemple.fr/2</link></item>
</channel></rss>"#;

    const ATOM: &str = r#"<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Blog</title>
  <entry>
    <title>Billet</title>
    <link rel="alternate" href="https://blog.fr/billet"/>
    <updated>2026-12-03T08:00:00Z</updated>
  </entry>
</feed>"#;

    #[test]
    fn lit_un_flux_rss() {
        let feed = parse_feed("https://exemple.fr/rss", RSS).unwrap();
        assert_eq!(feed.title, "Le Journal & co");
        assert_eq!(feed.items.len(), 2);
        assert_eq!(feed.items[0].title, "Premier titre");
        assert_eq!(feed.items[0].link, "https://exemple.fr/1");
        assert_eq!(
            feed.items[0].published.as_deref(),
            Some("Tue, 02 Dec 2026 10:00:00 GMT")
        );
        assert_eq!(feed.items[1].title, "Deuxième <b>titre</b>");
        assert_eq!(feed.items[1].published, None);
        assert_eq!(feed.error, None);
    }

    #[test]
    fn lit_un_flux_atom() {
        let feed = parse_feed("https://blog.fr/feed", ATOM).unwrap();
        assert_eq!(feed.title, "Blog");
        assert_eq!(feed.items.len(), 1);
        assert_eq!(feed.items[0].link, "https://blog.fr/billet");
        assert_eq!(
            feed.items[0].published.as_deref(),
            Some("2026-12-03T08:00:00Z")
        );
    }

    #[test]
    fn refuse_une_page_qui_nest_pas_un_flux() {
        let error = parse_feed("https://exemple.fr", "<html><body>Bonjour</body></html>");
        assert!(error.is_err());
    }

    #[test]
    fn garde_le_nom_de_domaine_sans_titre() {
        let feed = parse_feed(
            "https://www.exemple.fr/rss",
            "<rss><channel></channel></rss>",
        )
        .unwrap();
        assert_eq!(feed.title, "www.exemple.fr");
        assert!(feed.items.is_empty());
    }

    #[tokio::test]
    async fn refuse_les_adresses_non_https() {
        let error = fetch("http://exemple.fr/rss").await;
        assert!(matches!(error, Err(AppError::InvalidInput(_))));
    }
}
