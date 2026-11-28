import AuthGate from "./components/auth/AuthGate";
import JarvisInterface from "./components/JarvisInterface";

function App() {
  return (
    <AuthGate>
      <JarvisInterface />
    </AuthGate>
  );
}

export default App;
