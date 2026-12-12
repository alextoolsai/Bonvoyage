export function Placeholder({ title, text, emoji }: { title: string; text: string; emoji: string }) {
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="title">{title}</h1>
      </header>
      <div className="card empty">
        <span className="empty__emoji">{emoji}</span>
        {text}
      </div>
    </div>
  );
}
