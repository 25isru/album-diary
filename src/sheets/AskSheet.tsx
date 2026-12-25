import { Sheet } from '../components/Sheet';

/** A question with two answers. The safe one comes first; closing it means that one too. */
export function AskSheet({ title, text, yes, no, danger, onYes, onNo }: { title: string; text?: string; yes: string; no: string; danger?: boolean; onYes: () => void; onNo: () => void }) {
  const main = (text: string, run: () => void) => <button type="button" className="btn" onClick={run}>{text}</button>;
  const other = (text: string, run: () => void) => <button type="button" className={`btn quiet${danger ? ' danger' : ''}`} onClick={run}>{text}</button>;
  return (
    <Sheet label={title} title={title} className="ask-sheet" onClose={onNo}>
      {text && <p className="ask-text">{text}</p>}
      <div className="ask-btns">{danger ? <>{main(no, onNo)}{other(yes, onYes)}</> : <>{main(yes, onYes)}{other(no, onNo)}</>}</div>
    </Sheet>
  );
}
