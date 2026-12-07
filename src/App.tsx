import { Navigate, Route, Routes } from 'react-router-dom'
import Game from './game/Game'
import CustomCursor from './components/CustomCursor'
import './styles/index.css'

/** Todo el sitio es un menú de juego: cada sección tiene su ruta para poder compartirla. */
const App = () => (
  <>
    <CustomCursor />
    <Routes>
      {['/', '/proyectos', '/experiencia', '/perfil', '/contacto'].map((p) => (
        <Route key={p} path={p} element={<Game />} />
      ))}
      <Route path="/projects" element={<Navigate to="/proyectos" replace />} />
      <Route path="/about" element={<Navigate to="/perfil" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </>
)

export default App
