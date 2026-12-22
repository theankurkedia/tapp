import React from 'react';
import { CodeXml } from 'lucide-react';
import InfoSheet from './InfoSheet';

const SHEETS = {
  about: {
    title: 'About',
    text: 'Tapp is a two player game. The players have to tap on their portion of screen and the player to cover the screen with her/his color wins.',
  },
  howToPlay: {
    title: 'How to play',
    text: 'Just enter your name. Join the room. Share the room id with the other player and start tapping.',
  },
};

function Header() {
  const [openSheet, setOpenSheet] = React.useState<keyof typeof SHEETS | null>(
    null
  );

  return (
    <header className='header'>
      <span className='wordmark'>Tapp</span>
      <nav className='header-links'>
        <button
          type='button'
          className='header-link label'
          onClick={() => setOpenSheet('about')}
        >
          {SHEETS.about.title}
        </button>
        <button
          type='button'
          className='header-link label'
          onClick={() => setOpenSheet('howToPlay')}
        >
          {SHEETS.howToPlay.title}
        </button>
        <a
          className='header-link label'
          href='https://github.com/theankurkedia/tapp'
          target='_blank'
          rel='noreferrer'
        >
          <CodeXml size={14} />
          Source
        </a>
      </nav>
      {openSheet && (
        <InfoSheet
          title={SHEETS[openSheet].title}
          text={SHEETS[openSheet].text}
          onClose={() => setOpenSheet(null)}
        />
      )}
    </header>
  );
}

export default React.memo(Header);
