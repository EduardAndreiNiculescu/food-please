import { Shell } from './components/Shell';
import { FlowStory } from './components/FlowStory';
import { Empty, ToastProvider } from './components/ui';
import { HealthPage } from './pages/Health';
import { HomePage } from './pages/Home';
import { OrganizerPage } from './pages/Organizer';
import { SimPage } from './pages/Sim';
import { StandPage } from './pages/Stand';
import { Link, usePath } from './lib/router';

function Route() {
  const path = usePath();
  const stand = path.match(/^\/stand\/([\w-]+)\/?$/);
  if (stand) return <StandPage key={stand[1]} vendorId={stand[1]} />;
  switch (path.replace(/\/$/, '') || '/') {
    case '/':
      return <HomePage />;
    case '/organizator':
      return <OrganizerPage />;
    case '/sim':
      return <SimPage />;
    case '/demo':
      return <Shell title="Demo"><FlowStory /></Shell>;
    case '/health':
      return <HealthPage />;
    default:
      return (
        <Shell>
          <Empty icon="warn" title="Pagina nu există">
            <Link to="/">Înapoi la standuri</Link>
          </Empty>
        </Shell>
      );
  }
}

export function App() {
  return (
    <ToastProvider>
      <Route />
    </ToastProvider>
  );
}
