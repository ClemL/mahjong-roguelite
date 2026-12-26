"use client";

/**
 * The first tab stop on a screen whose controls come before the play: past the
 * lobby's header or the phone's bar, to the seats or the hand. Focus moves
 * without a hash, so the room's address stays exactly what the codes and the
 * other devices use, and Back is not spent undoing a jump.
 */
export function SkipLink() {
  return (
    <a
      className="skip-link"
      href="#content"
      onClick={(event) => {
        const target = document.getElementById("content");
        if (!target) return;
        event.preventDefault();
        target.focus();
      }}
    >
      Skip to content
    </a>
  );
}

/** Where the skip link lands. */
export function SkipTarget() {
  return <span id="content" tabIndex={-1} className="skip-target" />;
}
