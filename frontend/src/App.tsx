import { AuthProvider, useAuth } from "./context/AuthContext";
import { Login } from "./pages/Login";
import { Library } from "./pages/Library";

function Gate() {
  const { token } = useAuth();
  return token ? <Library /> : <Login />;
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
