import React from 'react';

function Footer() {
  return (
    <footer className='credit note'>
      Made by{' '}
      <a href='https://www.ankurkedia.com/' target='_blank' rel='noreferrer'>
        Ankur
      </a>
    </footer>
  );
}

export default React.memo(Footer);
