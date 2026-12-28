use super::*;

impl Room {
    pub fn recheck(&mut self, user: Option<&str>, accounts: &Accounts, asked_ms: u64) {
        self.recheck_matching(accounts, asked_ms, |_, seat| user.is_none_or(|u| u == seat.user));
    }

    // A scoped read can only refresh or revoke the sessions it queried.
    pub(crate) fn recheck_matching(&mut self, accounts: &Accounts, asked_ms: u64, selected: impl Fn(&str, &Seat) -> bool) {
        let mut removed = Vec::new();
        for (id, seat) in &mut self.seats {
            if !selected(id, seat) || seat.checked_ms > asked_ms {
                continue;
            }
            match accounts.get(&seat.hash).filter(|a| a.username == seat.user) {
                None => removed.push((id.clone(), line::SIGNED_OUT)),
                Some(account) => {
                    if let Some(role) = &account.role {
                        seat.checked_ms = asked_ms;
                        if *role != seat.role {
                            seat.role.clone_from(role);
                            self.world.set_role(id, role);
                            if let Some(line) = &seat.line {
                                line.send(&json!({"type":"event","event":"office-role","payload":{"role":role}}));
                            }
                        }
                    } else {
                        removed.push((id.clone(), line::REVOKED));
                    }
                }
            }
        }
        crate::actor::desks::release_invalid(self);
        for (id, reason) in removed {
            self.remove(&id, reason);
        }
    }
}
