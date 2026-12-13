import { HashRouter, Route, Routes, useLocation } from 'react-router-dom';
import { TabBar } from './components/TabBar';
import { useTripData } from './data/useTripData';
import { Days } from './screens/Days';
import { Menu } from './screens/Menu';
import { Overview } from './screens/Overview';
import { Balances } from './screens/Balances';
import { Analysis } from './screens/Analysis';
import { Categories } from './screens/Categories';
import { Settings } from './screens/Settings';
import { Budgets } from './screens/Budgets';
import { TripMapPage } from './screens/TripMapPage';
import { Tutorial } from './components/Tutorial';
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
        <Route path="/analyse" element={<Analysis data={data} />} />
        <Route path="/salden" element={<Balances data={data} />} />
        <Route path="/neu" element={<QuickEntry data={data} />} />
        <Route path="/ausgabe/:id" element={<QuickEntry data={data} />} />
        <Route path="/menue" element={<Menu data={data} />} />
        <Route path="/reise" element={<TripForm key={data.trip.id} trip={data.trip} participants={data.participants} />} />
        <Route path="/reise/neu" element={<TripForm key="new" />} />
        <Route path="/papierkorb" element={<Trash data={data} />} />
        <Route path="/kategorien" element={<Categories data={data} />} />
        <Route path="/einstellungen" element={<Settings data={data} />} />
        <Route path="/budgets" element={<Budgets data={data} />} />
        <Route path="/karte" element={<TripMapPage data={data} />} />
        <Route path="*" element={<Overview data={data} />} />
      </Routes>
      {TAB_PATHS.includes(pathname) && <TabBar />}
      {pathname === '/' && <Tutorial />}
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
