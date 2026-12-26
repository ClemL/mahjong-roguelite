"use client";

import { useEffect, useState } from "react";
import { Modal } from "./Modal";
import { easternTime, formatChangelogEntry } from "./easternTime";

const VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0";
const BUILD_TIME = process.env.NEXT_PUBLIC_BUILD_TIME ?? "";
const REPO_URL = "https://github.com/ClemL/mahjong";
const VERCEL_URL = "https://vercel.com/clem21/clem-mahjong";

/** Where the code and the deployments live, in the footer and atop the changelog. */
function SourceLinks() {
  return (
    <span className="build-info__links">
      <a href={REPO_URL} target="_blank" rel="noreferrer">
        GitHub
      </a>
      {" · "}
      <a href={VERCEL_URL} target="_blank" rel="noreferrer">
        Vercel
      </a>
    </span>
  );
}

/**
 * Build info plus the most recent changelog entry; clicking it opens the full
 * changelog. Entries live in `public/updates.txt`, one per line, oldest first.
 */
export function BuildFooter() {
  const [updates, setUpdates] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/updates.txt")
      .then((response) => (response.ok ? response.text() : Promise.reject(response.status)))
      .then((text) => {
        if (cancelled) return;
        setUpdates(
          text
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean),
        );
      })
      // A missing or unreadable changelog leaves the footer bare rather than
      // showing an error — it is never load-bearing.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Shown in Eastern time to the minute; the file keeps its UTC stamps.
  const shown = updates.map(formatChangelogEntry);
  const latest = shown[shown.length - 1];
  const buildTime = BUILD_TIME ? easternTime(BUILD_TIME) : "";

  return (
    <>
      <footer className="build-info">
        <div className="build-info__version">
          Hong Kong Mahjong · v{VERSION}
          {buildTime ? ` · built ${buildTime}` : ""} · <SourceLinks />
        </div>
        {latest ? (
          <button
            type="button"
            className="build-info__latest"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
          >
            {latest}
          </button>
        ) : null}
      </footer>

      <Modal open={open} title="Changelog" onClose={() => setOpen(false)}>
        <p className="changelog__note">
          Times in US Eastern. Source and deployments: <SourceLinks />
        </p>
        <ul className="changelog">
          {[...shown].reverse().map((line, i) => (
            // React escapes interpolated text, so a changelog line can never
            // inject markup.
            <li className="changelog__item" key={`${i}-${line.slice(0, 24)}`}>
              {line}
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}
