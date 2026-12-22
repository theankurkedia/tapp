import React from 'react';

function InputField({
  label,
  value,
  setValue,
  inputRef,
  hint,
  inputMode,
  autoComplete,
  isCode = false,
  readOnly = false,
}: {
  label: string;
  value: string;
  setValue: (val: string) => void;
  inputRef?: React.RefObject<HTMLInputElement>;
  hint?: string;
  inputMode?: 'text' | 'numeric';
  autoComplete?: string;
  isCode?: boolean;
  readOnly?: boolean;
}) {
  const id = React.useId();
  const hintId = `${id}-hint`;

  return (
    <div className='input-field'>
      <label htmlFor={id} className='label input-field-label'>
        {label}
      </label>
      <div className='input-box'>
        <input
          id={id}
          className={isCode ? 'input input-code' : 'input'}
          type='text'
          inputMode={inputMode}
          autoComplete={autoComplete}
          aria-describedby={hint ? hintId : undefined}
          readOnly={readOnly}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          ref={inputRef}
        />
        {hint && (
          <span id={hintId} className='label input-hint'>
            {hint}
          </span>
        )}
      </div>
    </div>
  );
}

export default React.memo(InputField);
