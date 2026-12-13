import { HashRouter, Route, Routes, useLocation } from 'react-router-dom';
import { TabBar } from './components/TabBar';
import { useTripData } from './data/useTripData';
import { Days } from './screens/Days';
import { Menu } from './screens/Menu';
import { Overview } from './screens/Overview';
import { Placeholder } from './screens/Placeholder';
import { Balances } from './screens/Balances';
import { Categories } from './screens/Categories';
import { QuickEntry } from './screens/QuickEntry';
import { Trash } from './screens/Trash';
import { TripForm } from './screens/TripForm';

const TAB_PATHS = ['/', '/tage', '/analyse', '/salden'];

function Shell() {
  const data = useTripData();
  const { pathname } = useLocation();
  if (data === undefined) return null; // loading (IndexedDB is fast; avoid flicker)
  if (data === null) {
    return (
      <Routes>
        <Route path="*" element={<TripForm onboarding />} />
      </Routes>
    );
  }
  return (
    <>
      <Routes>
        <Route path="/" element={<Overview data={data} />} />
        <Route path="/tage" element={<Days data={data} />} />
        <Route path="/analyse" element={<Placeholder title="Analyse" emoji="📊" text="Ring, Tagesbalken und Ortsvergleich kommen in Meilenstein 3." />} />
        <Route path="/salden" element={<Balances data={data} />} />
        <Route path="/neu" element={<QuickEntry data={data} />} />
        <Route path="/ausgabe/:id" element={<QuickEntry data={data} />} />
        <Route path="/menue" element={<Menu data={data} />} />
        <Route path="/reise" element={<TripForm key={data.trip.id} trip={data.trip} participants={data.participants} />} />
        <Route path="/reise/neu" element={<TripForm key="new" />} />
        <Route path="/papierkorb" element={<Trash data={data} />} />
        <Route path="/kategorien" element={<Categories data={data} />} />
        <Route path="*" element={<Overview data={data} />} />
      </Routes>
      {TAB_PATHS.includes(pathname) && <TabBar />}
    </>
  );
}

export function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  );
}
