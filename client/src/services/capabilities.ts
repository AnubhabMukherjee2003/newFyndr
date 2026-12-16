import { useEffect, useState } from 'react';
import { API_BASE_URL } from './mobileConfig';

let known: boolean | undefined;
let checkedAt = 0;
let pending: Promise<boolean> | undefined;

function load() {
  if (known !== undefined && Date.now() - checkedAt < 60_000)
    return Promise.resolve(known);
  if (!pending) {
    pending = fetch(API_BASE_URL + '/api/health')
      .then(async response => {
        if (!response.ok) return false;
        known = (await response.json()).features?.community === true;
        checkedAt = Date.now();
        return known === true;
      })
      .catch(() => known ?? false)
      .finally(() => {
        pending = undefined;
      });
  }
  return pending;
}

export function useCommunityAvailable() {
  const [available, setAvailable] = useState(known ?? false);
  useEffect(() => {
    let live = true;
    void load().then(value => {
      if (live) setAvailable(value);
    });
    return () => {
      live = false;
    };
  }, []);
  return available;
}
