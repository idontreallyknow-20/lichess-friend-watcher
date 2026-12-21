/** Four squares, one of them flagged: the game you are watching. */
export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 4 4" aria-hidden="true">
      <path d="M0 0h2v2H0z" className="mark__light" />
      <path d="M2 0h2v2H2z" className="mark__dark" />
      <path d="M0 2h2v2H0z" className="mark__flag" />
      <path d="M2 2h2v2H2z" className="mark__light" />
    </svg>
  );
}
