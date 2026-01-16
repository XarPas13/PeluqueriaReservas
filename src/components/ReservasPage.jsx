import React from "react";
import "./reservas.css"; // o la hoja de estilos que uses

export default function ReservasPage() {
  return (
    <header className="reservation-header">
      <div className="reservation-panel">
        {/* contenido del panel existente */}
      </div>

      <div className="reservation-logos" aria-hidden="false">
        <img className="reservation-logo" src="/assets/logos/logo1.png" alt="Logo 1" />
        <img className="reservation-logo" src="/assets/logos/logo2.png" alt="Logo 2" />
      </div>
    </header>
  );
}