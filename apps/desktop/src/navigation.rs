use crate::origin::{web_link, Origin};
use url::Url;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Target {
    Main,
    Embedded,
    Popup,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Decision {
    Allow,
    Browser,
    Download,
    Cancel,
}

pub struct Action {
    pub destination: Url,
    // None means a subframe or a missing source.
    pub main_source: Option<Url>,
    pub target: Target,
    pub clicked: bool,
    pub download: bool,
}

#[derive(Debug, PartialEq, Eq)]
pub enum ResponseDecision {
    Allow,
    Fail,
    Download,
    Cancel,
}

impl Origin {
    pub fn response(
        &self,
        main: bool,
        url: Option<&Url>,
        status: Option<isize>,
        displayable: bool,
        disposition: Option<&str>,
    ) -> ResponseDecision {
        use ResponseDecision::*;
        if !main {
            return Allow;
        }
        if status.is_some_and(|code| !(200..300).contains(&code)) {
            return Fail;
        }
        if !url.is_some_and(|u| self.contains(u)) {
            return Cancel;
        }
        let attachment = disposition.is_some_and(|value| {
            value
                .split(';')
                .next()
                .unwrap_or("")
                .trim()
                .eq_ignore_ascii_case("attachment")
        });
        if attachment || !displayable {
            Download
        } else {
            Allow
        }
    }

    pub fn decide(&self, action: &Action) -> Decision {
        use Decision::*;
        let url = &action.destination;
        let from_office = action
            .main_source
            .as_ref()
            .is_some_and(|u| self.contains(u));
        if action.download {
            return if from_office && (self.contains(url) || url.scheme() == "blob") {
                Download
            } else {
                Cancel
            };
        }
        match action.target {
            Target::Embedded => Allow,
            Target::Popup if !from_office => Cancel,
            _ if self.contains(url) => Allow,
            _ if from_office && action.clicked && web_link(url) => Browser,
            _ => Cancel,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use Decision::*;

    #[test]
    fn only_successful_office_responses_can_become_downloads() {
        use ResponseDecision as R;
        let office = Origin::parse("https://office.example").unwrap();
        let external = Url::parse("https://docs.example/").unwrap();
        let url = Some(&office.home);
        assert_eq!(office.response(true, url, Some(200), true, None), R::Allow);
        assert_eq!(office.response(true, url, Some(500), false, None), R::Fail);
        assert_eq!(
            office.response(true, url, Some(204), false, None),
            R::Download
        );
        assert_eq!(
            office.response(true, url, Some(200), true, Some("Attachment; filename=x")),
            R::Download
        );
        assert_eq!(
            office.response(true, Some(&external), Some(200), false, None),
            R::Cancel
        );
        assert_eq!(
            office.response(false, Some(&external), Some(404), true, None),
            R::Allow
        );
    }

    fn action(url: &str) -> Action {
        Action {
            destination: Url::parse(url).unwrap(),
            main_source: Some(Url::parse("https://office.example:5173/").unwrap()),
            target: Target::Popup,
            clicked: true,
            download: false,
        }
    }

    #[test]
    fn office_links_only_from_the_office() {
        let office = Origin::parse("https://Office.example:5173/").unwrap();
        let mut link = action("https://docs.example/guide");
        assert_eq!(office.decide(&link), Browser);
        link.main_source = Some(link.destination.clone());
        assert_eq!(office.decide(&link), Cancel);
        for bad in [
            "file:///Documents",
            "data:text/html,test",
            "javascript:alert(1)",
            "https://a@docs.example/",
        ] {
            assert_eq!(office.decide(&action(bad)), Cancel);
        }
    }

    #[test]
    fn external_links_require_main_frame_activation_even_in_popups() {
        let office = Origin::parse("https://office.example:5173").unwrap();
        for target in [Target::Popup, Target::Main] {
            let mut link = Action {
                target,
                ..action("http://other.example")
            };
            assert_eq!(office.decide(&link), Browser);
            link.clicked = false;
            assert_eq!(office.decide(&link), Cancel);
            link.destination = office.home.clone();
            assert_eq!(office.decide(&link), Allow);
            link.clicked = true;
            link.destination = Url::parse("https://other.example/").unwrap();
            link.main_source = None;
            assert_eq!(office.decide(&link), Cancel);
            link.target = Target::Embedded;
            assert_eq!(office.decide(&link), Allow);
        }
    }

    #[test]
    fn downloads_require_office_main_source_and_blob_or_office_destination() {
        let office = Origin::parse("https://office.example:5173").unwrap();
        let mut link = Action {
            download: true,
            ..action("blob:https://office.example:5173/123")
        };
        assert_eq!(office.decide(&link), Download);
        link.destination = office.home.clone();
        assert_eq!(office.decide(&link), Download);
        link.destination = Url::parse("https://other.example/").unwrap();
        assert_eq!(office.decide(&link), Cancel);
        link.destination = office.home.clone();
        link.main_source = None;
        assert_eq!(office.decide(&link), Cancel);
    }
}
