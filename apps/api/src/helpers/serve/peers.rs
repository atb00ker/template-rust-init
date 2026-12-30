use std::collections::HashMap;
use std::net::IpAddr;
use std::sync::{Arc, Mutex};

pub(super) struct Peers {
    limit: usize,
    counts: Mutex<HashMap<IpAddr, usize>>,
}

pub(super) struct Permit {
    peers: Arc<Peers>,
    peer: IpAddr,
}

impl Peers {
    pub(super) fn new(limit: usize) -> Arc<Self> {
        Arc::new(Self {
            limit,
            counts: Mutex::default(),
        })
    }

    pub(super) fn admit(self: &Arc<Self>, peer: IpAddr) -> Option<Permit> {
        let peer = peer.to_canonical();
        let mut counts = self
            .counts
            .lock()
            .expect("peer counter has no panicking callbacks");
        let count = counts.entry(peer).or_default();
        if *count >= self.limit {
            return None;
        }
        *count += 1;
        Some(Permit {
            peer,
            peers: self.clone(),
        })
    }
}

impl Drop for Permit {
    fn drop(&mut self) {
        let mut counts = self
            .peers
            .counts
            .lock()
            .expect("peer counter has no panicking callbacks");
        let count = counts
            .get_mut(&self.peer)
            .expect("a live permit owns one reservation");
        *count -= 1;
        if *count == 0 {
            counts.remove(&self.peer);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reserves_capacity_per_peer_and_releases_it_on_close() {
        let peers = Peers::new(1);
        let first = "192.0.2.1".parse().unwrap();
        let alias = "::ffff:192.0.2.1".parse().unwrap();
        let other = "192.0.2.2".parse().unwrap();
        let held = peers.admit(first).unwrap();
        assert!(peers.admit(first).is_none());
        assert!(peers.admit(alias).is_none());
        assert!(peers.admit(other).is_some());
        drop(held);
        assert!(peers.admit(first).is_some());
        assert!(peers.counts.lock().unwrap().is_empty());
    }
}
