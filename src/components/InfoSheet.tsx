import React from 'react';
import { X } from 'lucide-react';

function InfoSheet({
  title,
  text,
  onClose,
}: {
  title: string;
  text: string;
  onClose: () => void;
}) {
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const titleId = React.useId();

  React.useEffect(() => {
    const dialog = dialogRef.current;
    // StrictMode runs this twice, and showModal throws on an open dialog.
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  // Always close through the dialog so the browser returns focus to the opener.
  const close = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      className='sheet'
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className='sheet-body'>
        <div className='sheet-header'>
          <h2 id={titleId} className='label'>
            {title}
          </h2>
          <button
            type='button'
            className='sheet-close'
            aria-label='Close'
            onClick={close}
          >
            <X size={20} />
          </button>
        </div>
        <p className='sheet-text'>{text}</p>
      </div>
    </dialog>
  );
}

export default InfoSheet;
