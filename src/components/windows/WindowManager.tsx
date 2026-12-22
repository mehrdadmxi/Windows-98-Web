import React, { Suspense, lazy } from 'react';
import { WindowInstance } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { DesktopWindow } from './DesktopWindow';

// Lazy-loaded applications and games for performance
const ExplorerApp = lazy(() => import('../../applications/explorer/ExplorerApp'));
const NotepadApp = lazy(() => import('../../applications/notepad/NotepadApp'));
const WordPadApp = lazy(() => import('../../applications/wordpad/WordPadApp'));
const PaintApp = lazy(() => import('../../applications/paint/PaintApp'));
const CalculatorApp = lazy(() => import('../../applications/calculator/CalculatorApp'));
const CharacterMapApp = lazy(() => import('../../applications/charmap/CharacterMapApp'));
const CommandPromptApp = lazy(() => import('../../applications/command-prompt/CommandPromptApp'));
const InternetExplorerApp = lazy(() => import('../../applications/browser/InternetExplorerApp'));
const InstalledWebAppWindow = lazy(() => import('../../applications/browser/InstalledWebAppWindow'));
const OutlookExpressApp = lazy(() => import('../../applications/outlook/OutlookExpressApp'));
const MediaPlayerApp = lazy(() => import('../../applications/media-player/MediaPlayerApp'));
const SoundRecorderApp = lazy(() => import('../../applications/sound-recorder/SoundRecorderApp'));
const VolumeControlApp = lazy(() => import('../../applications/volume-control/VolumeControlApp'));
const ControlPanelApp = lazy(() => import('../../applications/control-panel/ControlPanelApp'));
const NetworkNeighborhoodApp = lazy(() => import('../../applications/network/NetworkNeighborhoodApp'));
const BriefcaseApp = lazy(() => import('../../applications/briefcase/BriefcaseApp'));
const HelpApp = lazy(() => import('../../applications/help/HelpApp'));
const AiRobotApp = lazy(() => import('../../applications/ai-assistant/AiRobotApp'));
const CloudStorageApp = lazy(() => import('../../applications/cloud-storage/CloudStorageApp'));
const AdminConsoleApp = lazy(() => import('../../applications/admin/AdminConsoleApp'));

const MinesweeperApp = lazy(() => import('../../games/minesweeper/MinesweeperApp'));
const SolitaireApp = lazy(() => import('../../games/solitaire/SolitaireApp'));
const SpiderSolitaireApp = lazy(() => import('../../games/spider/SpiderSolitaireApp'));
const FreeCellApp = lazy(() => import('../../games/freecell/FreeCellApp'));
const HeartsApp = lazy(() => import('../../games/hearts/HeartsApp'));
const PinballApp = lazy(() => import('../../games/pinball/PinballApp'));
const SnakeApp = lazy(() => import('../../games/snake/SnakeApp'));
const TetrisApp = lazy(() => import('../../games/tetris/TetrisApp'));
const WinampApp = lazy(() => import('../../applications/winamp/WinampApp'));
const GamesFolderApp = lazy(() => import('../../applications/games-folder/GamesFolderApp'));
const OnlineArcadeApp = lazy(() => import('../../games/online/OnlineArcadeApp'));
const StickyNotesApp = lazy(() => import('../../applications/sticky-notes/StickyNotesApp'));
const TaskManagerApp = lazy(() => import('../../applications/task-manager/TaskManagerApp'));
const BuggyProgramApp = lazy(() => import('../../applications/buggy-program/BuggyProgramApp'));

function renderApp(win: WindowInstance) {
  switch (win.appId) {
    case 'my-computer':
      return <ExplorerApp win={win} mode="my-computer" />;
    case 'recycle-bin':
      return <ExplorerApp win={win} mode="recycle-bin" />;
    case 'explorer':
      return <ExplorerApp win={win} mode="explorer" />;
    case 'network':
      return <NetworkNeighborhoodApp win={win} />;
    case 'briefcase':
      return <BriefcaseApp win={win} />;
    case 'notepad':
      return <NotepadApp win={win} />;
    case 'wordpad':
      return <WordPadApp win={win} />;
    case 'paint':
      return <PaintApp win={win} />;
    case 'calculator':
      return <CalculatorApp win={win} />;
    case 'charmap':
      return <CharacterMapApp win={win} />;
    case 'cmd':
      return <CommandPromptApp win={win} />;
    case 'ie':
      return <InternetExplorerApp win={win} />;
    case 'web-app':
      return <InstalledWebAppWindow win={win} />;
    case 'outlook':
      return <OutlookExpressApp win={win} />;
    case 'media-player':
      return <MediaPlayerApp win={win} />;
    case 'sound-recorder':
      return <SoundRecorderApp win={win} />;
    case 'volume-control':
      return <VolumeControlApp win={win} />;
    case 'control-panel':
      return <ControlPanelApp win={win} />;
    case 'ai-assistant':
      return <AiRobotApp win={win} />;
    case 'cloud-storage':
      return <CloudStorageApp win={win} />;
    case 'admin-console':
      return <AdminConsoleApp win={win} />;
    case 'help':
      return <HelpApp win={win} />;
    case 'minesweeper':
      return <MinesweeperApp win={win} />;
    case 'solitaire':
      return <SolitaireApp win={win} />;
    case 'freecell':
      return <FreeCellApp win={win} />;
    case 'hearts':
      return <HeartsApp win={win} />;
    case 'pinball':
      return <PinballApp win={win} />;
    case 'spider-solitaire':
      return <SpiderSolitaireApp win={win} />;
    case 'snake':
      return <SnakeApp win={win} />;
    case 'tetris':
      return <TetrisApp win={win} />;
    case 'winamp':
      return <WinampApp win={win} />;
    case 'games-folder':
      return <GamesFolderApp win={win} />;
    case 'online-arcade':
      return <OnlineArcadeApp win={win} />;
    case 'sticky-notes':
      return <StickyNotesApp win={win} />;
    case 'task-manager':
      return <TaskManagerApp win={win} />;
    case 'buggy-program':
      return <BuggyProgramApp win={win} />;
    default:
      return <div className="p-4">Application not found.</div>;
  }
}

export const WindowManager: React.FC = () => {
  const windows = useOSStore((s) => s.windows);
  const activeWindowId = useOSStore((s) => s.activeWindowId);

  return (
    <>
      {windows.map((win) => (
        <DesktopWindow key={win.id} win={win} active={win.id === activeWindowId}>
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center bg-[var(--win-face)] text-[11px]">
                Loading {win.title}...
              </div>
            }
          >
            {renderApp(win)}
          </Suspense>
        </DesktopWindow>
      ))}
    </>
  );
};
