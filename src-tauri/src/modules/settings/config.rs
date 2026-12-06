//! Contenu de la configuration et migrations entre les versions du format.

use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

use crate::error::{AppError, AppResult};

/// Version actuelle du format du fichier de configuration.
/// À augmenter à chaque changement de format, en ajoutant une étape dans [`migrate`].
pub const CURRENT_VERSION: u32 = 4;

/// Configuration complète de l'application, enregistrée dans `config.json`.
///
/// Le Rust ne type que ce qu'il lit lui-même (`general`, `window`). Les autres
/// sections (`layout`, `github`, `gmail`, `appearance`…) sont gardées telles quelles,
/// et l'interface applique leurs défauts (voir `docs/adr/0001-config-opaque-et-modifications-par-section.md`).
///
/// `#[serde(default)]` : un champ absent du fichier prend sa valeur par défaut,
/// ce qui permet d'ajouter un réglage sans casser les fichiers existants.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Config {
    pub version: u32,
    pub general: GeneralSettings,
    pub window: WindowSettings,
    /// Sections que le Rust ne lit pas, gardées telles quelles.
    #[serde(flatten)]
    pub sections: Map<String, Value>,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            version: CURRENT_VERSION,
            general: GeneralSettings::default(),
            window: WindowSettings::default(),
            sections: Map::new(),
        }
    }
}

impl Config {
    /// Remplace une section de premier niveau. `general` et `window`, que le Rust lit,
    /// doivent être lisibles ; toute autre section est gardée telle quelle.
    pub fn set_section(&mut self, name: &str, value: Value) -> AppResult<()> {
        let invalid =
            |e: serde_json::Error| AppError::InvalidInput(format!("section {name} : {e}"));
        match name {
            "version" => {
                return Err(AppError::InvalidInput(
                    "la version de la configuration ne se modifie pas".into(),
                ))
            }
            "general" => self.general = serde_json::from_value(value).map_err(invalid)?,
            "window" => {
                // Le dernier bord est tenu par le Rust (voir `remember_dock`) : une
                // copie ancienne de l'interface ne doit pas l'écraser.
                let last_dock = self.window.last_dock;
                self.window = serde_json::from_value(value).map_err(invalid)?;
                self.window.last_dock = last_dock;
            }
            _ => {
                self.sections.insert(name.to_string(), value);
            }
        }
        Ok(())
    }
}

/// Réglages généraux.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct GeneralSettings {
    /// Langue de l'interface (`fr` uniquement pour l'instant).
    pub language: String,
    /// Notifications Windows activées pour toute l'application.
    pub notifications_enabled: bool,
    /// Mode focus : aucune notification, et la liste de tâches ne montre que ce qui reste à faire.
    pub focus_mode: bool,
}

impl Default for GeneralSettings {
    fn default() -> Self {
        Self {
            language: "fr".into(),
            notifications_enabled: true,
            focus_mode: false,
        }
    }
}

/// Options d'affichage de la fenêtre. Sa taille et sa position sont retenues à part,
/// par le plugin `window-state` (fichier `.window-state.json`).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct WindowSettings {
    /// Fenêtre toujours au-dessus des autres.
    pub always_on_top: bool,
    /// Fenêtre en plein écran.
    pub fullscreen: bool,
    /// Bord de l'écran où la fenêtre est ancrée en encoche (`none` : fenêtre normale).
    pub dock: DockEdge,
    /// Apparence de l'encoche quand la fenêtre ancrée est repliée.
    pub notch_style: NotchStyle,
    /// Lâcher la fenêtre avec la souris contre un bord de l'écran l'y ancre.
    pub dock_on_drag: bool,
    /// Dernier bord où la fenêtre a été ancrée, repris par le bouton « Ancrer » de la
    /// barre de titre. Gauche par défaut ; jamais `none` (voir [`Self::remember_dock`]).
    pub last_dock: DockEdge,
    /// Format de la fenêtre normale ; `custom` : la taille donnée à la main.
    pub window_size: SizePreset,
    /// Format du panneau de l'encoche ouverte.
    pub notch_size: SizePreset,
    /// Grille du format personnalisé de l'encoche (en haut ou en bas de l'écran).
    pub notch_grid: GridShape,
    /// Raccourci clavier global qui ouvre ou replie l'encoche (vide : aucun).
    pub toggle_shortcut: String,
}

impl WindowSettings {
    /// Retient le bord actuel comme dernier bord utilisé, quelle que soit la façon
    /// dont la fenêtre a été ancrée (paramètres, fenêtre lâchée contre un bord…).
    pub fn remember_dock(&mut self) {
        if self.dock != DockEdge::None {
            self.last_dock = self.dock;
        } else if self.last_dock == DockEdge::None {
            self.last_dock = DockEdge::Left;
        }
    }
}

impl Default for WindowSettings {
    fn default() -> Self {
        Self {
            always_on_top: false,
            fullscreen: false,
            dock: DockEdge::None,
            notch_style: NotchStyle::Logo,
            dock_on_drag: true,
            last_dock: DockEdge::Left,
            window_size: SizePreset::Medium,
            notch_size: SizePreset::Small,
            notch_grid: GridShape::default(),
            toggle_shortcut: crate::shortcut::DEFAULT.into(),
        }
    }
}

/// Bord de l'écran où la fenêtre est ancrée. Une valeur inconnue revient à `none`.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum DockEdge {
    Top,
    Bottom,
    Left,
    Right,
    #[serde(rename = "top-left")]
    TopLeft,
    #[serde(rename = "top-right")]
    TopRight,
    #[serde(rename = "bottom-left")]
    BottomLeft,
    #[serde(rename = "bottom-right")]
    BottomRight,
    /// Fenêtre normale, non ancrée.
    #[default]
    #[serde(other)]
    None,
}

impl DockEdge {
    /// Bords de l'écran auxquels la fenêtre est ancrée : haut, bas, gauche, droite.
    /// Un coin ancre deux bords adjacents.
    pub fn anchors(self) -> [bool; 4] {
        match self {
            DockEdge::Top => [true, false, false, false],
            DockEdge::Bottom => [false, true, false, false],
            DockEdge::Left => [false, false, true, false],
            DockEdge::Right => [false, false, false, true],
            DockEdge::TopLeft => [true, false, true, false],
            DockEdge::TopRight => [true, false, false, true],
            DockEdge::BottomLeft => [false, true, true, false],
            DockEdge::BottomRight => [false, true, false, true],
            DockEdge::None => [false; 4],
        }
    }
}

/// Format de taille prédéfini (voir `src/lib/grid/sizes.ts`). Une valeur inconnue
/// revient à `custom`.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum SizePreset {
    Small,
    Medium,
    Large,
    /// Taille libre.
    #[default]
    #[serde(other)]
    Custom,
}

/// Grille de cases (largeur × hauteur). L'interface la ramène dans ses bornes.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct GridShape {
    pub columns: u32,
    pub rows: u32,
}

impl Default for GridShape {
    fn default() -> Self {
        Self {
            columns: 16,
            rows: 8,
        }
    }
}

/// Apparence de l'encoche repliée. Une valeur inconnue revient à `logo`.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum NotchStyle {
    /// Encoche entièrement noire.
    Black,
    /// Encoche noire avec le logo de l'application.
    #[default]
    #[serde(other)]
    Logo,
}

/// Identifiant et nom de l'écran d'accueil.
const HOME_PAGE_ID: &str = "accueil";
const HOME_PAGE_NAME: &str = "Accueil";

/// Raison pour laquelle un fichier n'a pas pu être lu.
#[derive(Debug, PartialEq, Eq)]
pub enum ParseError {
    /// Le fichier n'est pas du JSON valide, ou son contenu est incohérent.
    Invalid(String),
    /// Le fichier vient d'une version plus récente de l'application.
    TooRecent(u32),
}

/// Lit le texte d'un fichier de configuration, en le migrant si besoin.
pub fn parse(text: &str) -> Result<Config, ParseError> {
    let mut value: Value =
        serde_json::from_str(text).map_err(|e| ParseError::Invalid(e.to_string()))?;
    if !value.is_object() {
        return Err(ParseError::Invalid(
            "le fichier ne contient pas un objet JSON".into(),
        ));
    }
    migrate(&mut value)?;
    serde_json::from_value(value).map_err(|e| ParseError::Invalid(e.to_string()))
}

/// Fait passer un fichier de son ancienne version à [`CURRENT_VERSION`], étape par étape.
///
/// Pour un nouveau format : ajouter une étape `n => …` qui passe de la version `n`
/// à `n + 1`, puis augmenter [`CURRENT_VERSION`]. Chaque étape ne connaît que la
/// version précédente.
fn migrate(value: &mut Value) -> Result<(), ParseError> {
    // Un fichier sans numéro de version est traité comme la version 1.
    let mut version = value
        .get("version")
        .and_then(Value::as_u64)
        .map_or(1, |v| u32::try_from(v).unwrap_or(u32::MAX));

    if version > CURRENT_VERSION {
        return Err(ParseError::TooRecent(version));
    }
    while version < CURRENT_VERSION {
        match version {
            1 => tiles_into_pages(value),
            2 => add_home_page(value),
            3 => grid_into_cells(value),
            _ => {}
        }
        version += 1;
    }
    value["version"] = Value::from(CURRENT_VERSION);
    Ok(())
}

/// Version 1 → 2 : la liste unique de tuiles devient la première page.
fn tiles_into_pages(value: &mut Value) {
    let Some(layout) = value.get_mut("layout").and_then(Value::as_object_mut) else {
        return;
    };
    if let Some(tiles) = layout.remove("tiles") {
        layout.insert(
            "pages".into(),
            serde_json::json!([{ "id": "page-1", "name": "Principal", "tiles": tiles }]),
        );
    }
}

/// Version 3 → 4 : chaque case de la grille est divisée par 4 de côté. Une tuile
/// et le format personnalisé de l'encoche gardent ainsi leur taille à l'écran.
fn grid_into_cells(value: &mut Value) {
    const FACTOR: u64 = 4;
    let pages = value
        .get_mut("layout")
        .and_then(|l| l.get_mut("pages"))
        .and_then(Value::as_array_mut);
    for page in pages.into_iter().flatten() {
        let Some(tiles) = page.get_mut("tiles").and_then(Value::as_array_mut) else {
            continue;
        };
        for tile in tiles.iter_mut() {
            let Some((columns, rows)) = tile
                .get("size")
                .and_then(Value::as_str)
                .and_then(|size| size.split_once('x'))
                .and_then(|(c, r)| Some((c.parse::<u64>().ok()?, r.parse::<u64>().ok()?)))
            else {
                continue;
            };
            tile["size"] = Value::from(format!("{}x{}", columns * FACTOR, rows * FACTOR));
        }
    }
    let Some(grid) = value
        .get_mut("window")
        .and_then(|w| w.get_mut("notchGrid"))
        .and_then(Value::as_object_mut)
    else {
        return;
    };
    for key in ["columns", "rows"] {
        if let Some(n) = grid.get(key).and_then(Value::as_u64) {
            grid.insert(key.into(), Value::from(n * FACTOR));
        }
    }
}

/// Version 2 → 3 : ajoute l'écran d'accueil en tête (heure, météo, tâches).
/// La première liste de tâches existante y est déplacée, avec ses tâches.
fn add_home_page(value: &mut Value) {
    let Some(pages) = value
        .get_mut("layout")
        .and_then(|l| l.get_mut("pages"))
        .and_then(Value::as_array_mut)
    else {
        return;
    };
    if pages
        .iter()
        .any(|p| p.get("home") == Some(&Value::Bool(true)))
    {
        return;
    }
    let ids: Vec<String> = pages
        .iter()
        .filter_map(|p| p.get("tiles").and_then(Value::as_array))
        .flatten()
        .filter_map(|t| t.get("id").and_then(Value::as_str).map(String::from))
        .collect();
    let free_id = |kind: &str| {
        (1..)
            .map(|n| format!("{kind}-{n}"))
            .find(|id| !ids.contains(id))
            .unwrap_or_default()
    };
    let tile = |kind: &str, title: &str, size: &str| serde_json::json!({ "id": free_id(kind), "kind": kind, "title": title, "size": size });
    let clock = tile("clock", "Horloge", "2x1");
    let weather = tile("weather", "Météo", "2x1");

    // Déplace la première liste de tâches, pour garder les tâches déjà notées.
    let mut todos = None;
    for page in pages.iter_mut() {
        let Some(tiles) = page.get_mut("tiles").and_then(Value::as_array_mut) else {
            continue;
        };
        if let Some(index) = tiles
            .iter()
            .position(|t| t.get("kind").and_then(Value::as_str) == Some("todos"))
        {
            let mut moved = tiles.remove(index);
            moved["size"] = Value::from("2x2");
            todos = Some(moved);
            break;
        }
    }
    let todos = todos.unwrap_or_else(|| tile("todos", "Tâches à faire", "2x2"));

    let id_taken = pages
        .iter()
        .any(|p| p.get("id").and_then(Value::as_str) == Some(HOME_PAGE_ID));
    let page_id = if id_taken {
        format!("{HOME_PAGE_ID}-{}", pages.len() + 1)
    } else {
        HOME_PAGE_ID.to_string()
    };
    pages.insert(
        0,
        serde_json::json!({
            "id": page_id,
            "name": HOME_PAGE_NAME,
            "home": true,
            "tiles": [clock, weather, todos],
        }),
    );
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Pages de la config, lues dans la section opaque `layout`.
    fn pages(config: &Config) -> &Vec<Value> {
        config.sections["layout"]["pages"].as_array().unwrap()
    }

    #[test]
    fn default_config_only_holds_what_the_rust_reads() {
        let config = Config::default();
        assert_eq!(config.version, CURRENT_VERSION);
        assert!(config.general.notifications_enabled);
        assert_eq!(config.general.language, "fr");
        assert!(!config.window.always_on_top && !config.window.fullscreen);
        // Pages, tuiles et réglages des modules : leurs défauts viennent de l'interface.
        assert!(config.sections.is_empty());
    }

    #[test]
    fn unknown_sections_and_fields_survive_a_round_trip() {
        let text = r#"{ "version": 3,
            "layout": { "pages": [{ "id": "p", "name": "P", "tiles": [{
                "id": "clock-1", "kind": "clock", "title": "Horloge", "size": "2x1",
                "optionDuFutur": [1, 2, 3] }] }] },
            "appearance": { "theme": "neon", "nouveauReglage": true },
            "calendrier": { "refreshMinutes": 10 } }"#;
        let config = parse(text).unwrap();
        let written = serde_json::to_string(&config).unwrap();
        let reread: Value = serde_json::from_str(&written).unwrap();
        assert_eq!(
            reread["layout"]["pages"][0]["tiles"][0]["optionDuFutur"],
            serde_json::json!([1, 2, 3])
        );
        assert_eq!(reread["appearance"]["theme"], "neon");
        assert_eq!(reread["appearance"]["nouveauReglage"], true);
        assert_eq!(reread["calendrier"]["refreshMinutes"], 10);
        assert_eq!(parse(&written).unwrap(), config);
    }

    #[test]
    fn written_config_reads_back_identical() {
        let mut config = Config::default();
        config.general.notifications_enabled = false;
        let text = serde_json::to_string_pretty(&config).unwrap();
        assert!(text.contains("\"notificationsEnabled\": false"));
        assert_eq!(parse(&text).unwrap(), config);
    }

    #[test]
    fn size_presets_read_and_fall_back() {
        let config = parse(
            r#"{ "version": 3, "window": { "windowSize": "large", "notchSize": "custom", "notchGrid": { "columns": 6, "rows": 1 } } }"#,
        )
        .unwrap();
        assert_eq!(config.window.window_size, SizePreset::Large);
        assert_eq!(config.window.notch_size, SizePreset::Custom);
        // Version 3 : la grille d'avant (6 × 1) devient 24 × 4 cases.
        assert_eq!(
            config.window.notch_grid,
            GridShape {
                columns: 24,
                rows: 4
            }
        );
        let written = serde_json::to_string(&config).unwrap();
        assert!(written.contains(r#""windowSize":"large""#));
        assert!(written.contains(r#""notchGrid":{"columns":24,"rows":4}"#));

        // Ancienne configuration : fenêtre moyenne, petite encoche ; valeur inconnue : libre.
        let old = parse(r#"{ "version": 3, "window": {} }"#).unwrap();
        assert_eq!(old.window.window_size, SizePreset::Medium);
        assert_eq!(old.window.notch_size, SizePreset::Small);
        assert_eq!(old.window.notch_grid, GridShape::default());
        let odd = parse(r#"{ "version": 3, "window": { "windowSize": "geant" } }"#).unwrap();
        assert_eq!(odd.window.window_size, SizePreset::Custom);
    }

    #[test]
    fn version_3_tiles_and_pages_move_to_the_finer_grid() {
        let config = parse(
            r#"{ "version": 3, "layout": { "pages": [{ "id": "p", "name": "P", "tiles": [
                { "id": "clock-1", "kind": "clock", "title": "Horloge", "size": "2x1" },
                { "id": "gmail-1", "kind": "gmail", "title": "Gmail", "size": "1x1" },
                { "id": "odd-1", "kind": "odd", "title": "Bizarre", "size": "geant" }] }] } }"#,
        )
        .unwrap();
        assert_eq!(config.version, CURRENT_VERSION);
        let sizes: Vec<&str> = pages(&config)[0]["tiles"]
            .as_array()
            .unwrap()
            .iter()
            .map(|tile| tile["size"].as_str().unwrap())
            .collect();
        assert_eq!(sizes, ["8x4", "4x4", "geant"]);
    }

    #[test]
    fn a_corner_is_read_written_and_remembered_as_the_last_dock() {
        let config = parse(r#"{ "version": 3, "window": { "dock": "top-right" } }"#).unwrap();
        assert_eq!(config.window.dock, DockEdge::TopRight);
        assert!(serde_json::to_string(&config)
            .unwrap()
            .contains(r#""dock":"top-right""#));

        let mut config = config;
        config.window.dock = DockEdge::None;
        config.window.last_dock = DockEdge::Left;
        config.window.dock = DockEdge::BottomLeft;
        config.window.remember_dock();
        assert_eq!(config.window.last_dock, DockEdge::BottomLeft);
    }

    #[test]
    fn window_dock_reads_and_falls_back_to_a_normal_window() {
        let config =
            parse(r#"{ "version": 3, "window": { "dock": "left", "notchStyle": "black" } }"#)
                .unwrap();
        assert_eq!(config.window.dock, DockEdge::Left);
        assert_eq!(config.window.notch_style, NotchStyle::Black);
        let written = serde_json::to_string(&config).unwrap();
        assert!(written.contains(r#""dock":"left""#));
        assert!(written.contains(r#""notchStyle":"black""#));

        // Ancienne configuration ou valeur inconnue : fenêtre normale, encoche avec logo.
        let old = parse(r#"{ "version": 3, "window": { "alwaysOnTop": true } }"#).unwrap();
        assert_eq!(old.window.dock, DockEdge::None);
        assert_eq!(old.window.notch_style, NotchStyle::Logo);
        assert!(old.window.dock_on_drag);
        let odd =
            parse(r#"{ "version": 3, "window": { "dock": "milieu", "notchStyle": "rose" } }"#)
                .unwrap();
        assert_eq!(odd.window.dock, DockEdge::None);
        assert_eq!(odd.window.notch_style, NotchStyle::Logo);
    }

    #[test]
    fn last_dock_is_left_by_default_and_follows_each_docking() {
        // Ancienne configuration sans ce champ : gauche, sans migration.
        let mut config = parse(r#"{ "version": 3, "window": {} }"#).unwrap();
        assert_eq!(config.window.last_dock, DockEdge::Left);

        config.window.dock = DockEdge::Top;
        config.window.remember_dock();
        assert_eq!(config.window.last_dock, DockEdge::Top);
        let written = serde_json::to_string(&config).unwrap();
        assert!(written.contains(r#""lastDock":"top""#));

        // Revenir en fenêtre normale garde le dernier bord.
        config.window.dock = DockEdge::None;
        config.window.remember_dock();
        assert_eq!(config.window.last_dock, DockEdge::Top);

        // `none` ou une valeur inconnue n'est pas un bord : retour à gauche.
        let mut odd = parse(r#"{ "version": 3, "window": { "lastDock": "milieu" } }"#).unwrap();
        odd.window.remember_dock();
        assert_eq!(odd.window.last_dock, DockEdge::Left);
    }

    #[test]
    fn missing_fields_take_default_values() {
        let config = parse(r#"{ "version": 1, "general": {} }"#).unwrap();
        assert!(config.general.notifications_enabled);
        assert!(!config.sections.contains_key("layout"));
    }

    #[test]
    fn version_1_tiles_become_a_page_after_the_home_page() {
        let text = r#"{ "version": 1, "layout": { "tiles": [
            { "id": "todos-1", "kind": "todos", "title": "Tâches", "size": "2x2",
              "todos": [{ "id": "t1", "text": "Courses" }] }
        ] } }"#;
        let config = parse(text).unwrap();
        assert_eq!(config.version, CURRENT_VERSION);
        let pages = pages(&config);
        let names: Vec<&str> = pages.iter().map(|p| p["name"].as_str().unwrap()).collect();
        assert_eq!(names, ["Accueil", "Principal"]);
        // La liste de tâches passe sur l'écran d'accueil, avec ses tâches.
        assert_eq!(pages[0]["home"], true);
        assert_eq!(pages[0]["tiles"][2]["todos"][0]["text"], "Courses");
        assert_eq!(pages[1]["tiles"].as_array().unwrap().len(), 0);
    }

    #[test]
    fn version_2_gets_a_home_page_with_unique_tile_ids() {
        let text = r#"{ "version": 2, "layout": { "pages": [
            { "id": "page-1", "name": "Travail", "tiles": [
                { "id": "clock-1", "kind": "clock", "title": "Horloge", "size": "1x1" },
                { "id": "todos-1", "kind": "todos", "title": "Courses", "size": "1x1",
                  "todos": [{ "id": "t1", "text": "Pain" }] }] }
        ] } }"#;
        let config = parse(text).unwrap();
        let home = &pages(&config)[0];
        assert_eq!(
            (&home["id"], &home["name"]),
            (&"accueil".into(), &"Accueil".into())
        );
        let ids: Vec<&str> = home["tiles"]
            .as_array()
            .unwrap()
            .iter()
            .map(|t| t["id"].as_str().unwrap())
            .collect();
        assert_eq!(ids, ["clock-2", "weather-1", "todos-1"]);
        assert_eq!(home["tiles"][2]["title"], "Courses");
        assert_eq!(home["tiles"][2]["size"], "8x8");
        assert_eq!(pages(&config)[1]["tiles"].as_array().unwrap().len(), 1);
    }

    #[test]
    fn version_2_without_todos_gets_a_new_list() {
        let text = r#"{ "version": 2, "layout": { "pages": [{ "id": "p", "name": "P" }] } }"#;
        let config = parse(text).unwrap();
        let todos = &pages(&config)[0]["tiles"][2];
        assert_eq!(todos["id"], "todos-1");
        assert_eq!(todos["title"], "Tâches à faire");
    }

    #[test]
    fn file_without_version_is_read_as_version_1() {
        let config = parse(r#"{ "general": { "notificationsEnabled": false } }"#).unwrap();
        assert_eq!(config.version, CURRENT_VERSION);
        assert!(!config.general.notifications_enabled);
    }

    #[test]
    fn rejects_invalid_json() {
        assert!(matches!(
            parse("{ pas du json"),
            Err(ParseError::Invalid(_))
        ));
        assert!(matches!(parse("[1, 2]"), Err(ParseError::Invalid(_))));
    }

    #[test]
    fn rejects_file_from_newer_version() {
        let text = format!(r#"{{ "version": {} }}"#, CURRENT_VERSION + 1);
        assert_eq!(
            parse(&text),
            Err(ParseError::TooRecent(CURRENT_VERSION + 1))
        );
    }

    #[test]
    fn a_section_change_replaces_only_that_section() {
        let mut config = Config::default();
        config
            .set_section("layout", serde_json::json!({ "pages": [] }))
            .unwrap();
        config
            .set_section(
                "general",
                serde_json::json!({ "notificationsEnabled": false }),
            )
            .unwrap();
        assert_eq!(
            config.sections["layout"],
            serde_json::json!({ "pages": [] })
        );
        assert!(!config.general.notifications_enabled);
        // Champ absent de la section : sa valeur par défaut.
        assert_eq!(config.general.language, "fr");
    }

    #[test]
    fn a_section_the_rust_reads_must_be_readable() {
        let mut config = Config::default();
        let error = config
            .set_section("window", serde_json::json!("pas un objet"))
            .unwrap_err();
        assert_eq!(error.code(), "invalid_input");
        assert_eq!(config, Config::default());
        assert_eq!(
            config
                .set_section("version", serde_json::json!(1))
                .unwrap_err()
                .code(),
            "invalid_input"
        );
    }
}
