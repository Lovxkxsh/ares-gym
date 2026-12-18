function InstagramButton() {
  return (
    <a
      className="instagram-button"
      href="https://www.instagram.com/coach_virat?knvt=MWJsczg5dzNzcnFtYQ=="
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Instagram"
    >
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
      <span>INSTAGRAM</span>
    </a>
  );
}

export default InstagramButton;
