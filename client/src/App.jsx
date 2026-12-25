import { Routes, Route } from 'react-router-dom';
import PublicLayout from './layouts/PublicLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Profile from './pages/Profile.jsx';
import Explore from './pages/Explore.jsx';
import ItemDetails from './pages/ItemDetails.jsx';
import ItemForm from './pages/ItemForm.jsx';
import Saved from './pages/Saved.jsx';
import Notifications from './pages/Notifications.jsx';
import Messages from './pages/Messages.jsx';
import Wanted from './pages/Wanted.jsx';
import UserProfile from './pages/UserProfile.jsx';
import Admin from './pages/Admin.jsx';
import ComingSoon from './pages/ComingSoon.jsx';
import DemoBar from './demo/DemoBar.jsx';

export default function App() {
  return (
    <>
    {__DEMO__ && <DemoBar />}
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/explore" element={<Explore />} />
        <Route path="/wanted" element={<Wanted />} />
        <Route path="/items/:id" element={<ItemDetails />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/saved" element={<Saved />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/users/:id" element={<UserProfile />} />
          <Route path="/items/new" element={<ItemForm />} />
          <Route path="/items/:id/edit" element={<ItemForm />} />
        </Route>
        <Route element={<ProtectedRoute adminOnly />}>
          <Route path="/admin" element={<Admin />} />
        </Route>
        <Route path="*" element={<ComingSoon title="Page not found" stage="-" />} />
      </Route>
    </Routes>
    </>
  );
}
