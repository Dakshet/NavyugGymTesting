import './App.css';
import Waiting from './Pages/Waiting';
import Home from './Pages/Home';
import Payment from './Pages/Payment';
// import Maintenance from './Pages/Maintenance';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation

} from "react-router-dom"
import AdminLogin from './Pages/AdminLogin';
import AdminPannel from './Pages/AdminPannel';
import Navbar from './Components/Navbar';
import GymState from './context/Gym/GymState';
import DeadlinePannel from './Pages/DeadlinePannel';
import AdminHome from './Pages/AdminHome';
import SearchResult from './Pages/SearchResult';
import SubscriptionEnd from './Pages/SubscriptionEnd';
import Footer from './Components/Footer';
import MonthTimer from './Components/MonthTimer';
import ScrollToTop from './Components/ScrollToTop';
import MembersData from './Pages/MembersData';
import CollectionReport from './Pages/CollectionReport';
import { AdminDashboardPage } from './admin-dashboard';
// import TestingPage from './Pages/TestingPage';

// Routes that render their own layout, so the shared Navbar/Footer are hidden.
export const CHROMELESS_ROUTES = ['/admin/home/test'];

function App() {
  return (
    <GymState>
      <div>
        <Router>
          {/* <ConditionalNavbar /> */}
          <WithChrome><Navbar /></WithChrome>
          <ScrollToTop />
          <Routes>

            {/* <Route path='/' element={<Maintenance />} /> */}
            <Route path='/' element={<Home />} />
            <Route path='/user/home' element={<Waiting />} />
            <Route path='/payment/:token' element={<Payment />} />
            <Route path='/admin' element={<AdminLogin />} />
            <Route path='/admin/home' element={<AdminHome />} />
            <Route path='/admin/home/test' element={<AdminDashboardPage />} />
            <Route path='/admin/add/panel' element={<AdminPannel />} />
            <Route path='/admin/membership/data' element={<MembersData />} />
            <Route path='/admin/membership/panel' element={<DeadlinePannel />} />
            <Route path='/admin/search/result' element={<SearchResult />} />
            <Route path='/admin/membership/end' element={<SubscriptionEnd />} />
            <Route path='/admin/collection' element={<CollectionReport />} />

            {/* <Route path='/' element={<TestingPage />} /> */}
          </Routes>
          <ConditionalMonthTimer />
          {/* <ConditionalFooter /> */}
          <WithChrome><Footer /></WithChrome>
        </Router>
      </div>
    </GymState>
  );
}


// // Helper component to conditionally display Navbar (hide on maintenance page)
// function ConditionalNavbar() {
//   const location = useLocation();
//   const hideOnRoutes = ['/']; // Routes where Navbar should be hidden

//   return !hideOnRoutes.includes(location.pathname) && <Navbar />;
// }

// // Helper component to conditionally display Footer (hide on maintenance page)
// function ConditionalFooter() {
//   const location = useLocation();
//   const hideOnRoutes = ['/']; // Routes where Footer should be hidden

//   return !hideOnRoutes.includes(location.pathname) && <Footer />;
// }

function WithChrome({ children }) {
  const location = useLocation();
  return CHROMELESS_ROUTES.includes(location.pathname) ? null : children;
}

// Helper component to conditionally display MonthTimer
function ConditionalMonthTimer() {
  const location = useLocation();
  const hideOnRoutes = ['/admin/home', '/admin/add/panel', '/admin/membership/data', '/admin/membership/panel', '/admin/search/result', '/admin/membership/end', '/admin/collection']; // Routes where MonthTimer should be display

  return hideOnRoutes.includes(location.pathname) && <MonthTimer />;
}

export default App;
