import { useState } from 'react';
import { Icon } from './Icon';

/** What you were writing under a log, for when you come back to it. */
const drafts = new Map<string, string>();

/** The comment line at the bottom of a log: one line, sent with Enter. The send button comes with the first letter. */
export function Composer({ id, onSend }: { id: string; onSend: (text: string) => void }) {
  const [text, setText] = useState(drafts.get(id) ?? '');
  const change = (v: string) => {
    setText(v);
    if (v) drafts.set(id, v);
    else drafts.delete(id);
  };
  const send = () => {
    if (!text.trim()) return;
    onSend(text.trim());
    change('');
  };
  return (
    <form className="composer action-bar" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <span className="grow" data-text={text || 'Write a comment'}>
        <input type="text" aria-label="Write a comment" placeholder="Write a comment" value={text} maxLength={300} enterKeyHint="send" autoComplete="off"
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            e.preventDefault();
            if (!e.repeat) send();
          }} />
      </span>
      {/* Tapping it keeps the field in use, so the keyboard stays for the next comment. */}
      {text.trim() && <button type="submit" className="send" aria-label="Send" onMouseDown={(e) => e.preventDefault()}><span><Icon name="up" size={21} stroke={2.6} /></span></button>}
    </form>
  );
}
