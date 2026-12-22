import { Component, type ReactNode } from 'react'
import { Aviso, Boton } from './sistema'

/** Si una parte no se puede cargar, lo dice y deja volver. El resto de la web sigue en pie. */
export class Red extends Component<{ children: ReactNode; volver: () => void }, { rota: boolean }> {
  state = { rota: false }
  static getDerivedStateFromError() {
    return { rota: true }
  }
  render() {
    if (!this.state.rota) return this.props.children
    return (
      <div className="red" role="alertdialog" aria-modal="true" aria-label="No se ha podido abrir" data-tono="sala">
        <Aviso clase="error" titulo="No se ha podido abrir">Puede ser la conexión, o que la web se haya actualizado. Vuelve a cargarla y prueba otra vez.</Aviso>
        <div className="s-botones">
          <Boton autoFocus onClick={() => location.reload()}>Volver a cargar</Boton>
          <Boton segundo icono="volver" onClick={this.props.volver}>Volver a las puertas</Boton>
        </div>
      </div>
    )
  }
}
