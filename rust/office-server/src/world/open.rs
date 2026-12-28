use super::*;
impl World {
    #[cfg(test)]
    pub fn new(map: FinishedMap) -> Self {
        Self::for_office(map, "12345678-1234-1234-1234-123456789abc".into(), 0)
    }
    pub fn for_office(map: FinishedMap, office: String, epoch_ms: u64) -> Self {
        super::signals::initialize();
        Self {
            world_version: 4,
            spotlight: Default::default(),
            retired_maps: Vec::new(),
            access: private_access::Access::new(&map),
            vehicles: vehicles::Vehicles::new(&map),
            seats: seating::SeatIndex::new(&map),
            ways: Default::default(),
            map: Arc::new(map),
            searches: Default::default(),
            talk: conversations::Conversations::new(office, epoch_ms),
            meets: Default::default(),
            people: BTreeMap::new(),
            roster: None,
            broadcasts: Vec::new(),
            directed: Vec::new(),
            next_marker_ms: 0,
            next_recovery_ms: 0,
        }
    }
}
