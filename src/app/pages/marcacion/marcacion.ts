import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MarcacionService } from '../../services/marcacion';
import { EmpleadoService } from '../../services/empleado';
import { Empleado } from '../../models/empleado';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface MarcacionReg {
  idMarcacion?: number;
  idEmpleado: number;
  fecha: string;
  horaEntrada?: string | null;
  horaSalida?: string | null;
  inicioDescanso?: string | null;
  finDescanso?: string | null;
  latitud?: number | null;
  longitud?: number | null;
  foto?: string | null;
  estado?: boolean;
  empleado?: Empleado;
}

@Component({
  selector: 'app-marcacion',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './marcacion.html',
  styleUrl: './marcacion.css',
  providers: [DatePipe]
})
export class Marcacion implements OnInit {
  private marcacionService = inject(MarcacionService);
  private empleadoService = inject(EmpleadoService);
  private cd = inject(ChangeDetectorRef);
  private datePipe = inject(DatePipe);

  listaMarcaciones: MarcacionReg[] = [];
  listaEmpleados: Empleado[] = [];

  mostrarModalCrear = false;
  mostrarModalDetalle = false;
  modoEdicion = false;

  formularioManual = {
    idEmpleado: 0,
    fecha: '',
    horaEntrada: '',
    horaSalida: '',
    horaDescanso: '',
    horaRegreso: ''
  };

  marcacionSeleccionada: MarcacionReg = {
    idEmpleado: 0,
    fecha: ''
  };

  ngOnInit(): void {
    this.cargarMarcaciones();
    this.cargarEmpleados();
  }

  cargarMarcaciones(): void {
    this.marcacionService.getMarcaciones().subscribe({
      next: (res: any[]) => {
        console.log('Marcaciones cargadas:', res);
        this.listaMarcaciones = res && res.length > 0 ? res.filter(m => m.estado === true) : [];
        this.cd.detectChanges();
      },
      error: (err: any) => console.error('Error al cargar marcas:', err)
    });
  }

  cargarEmpleados(): void {
    this.empleadoService.listar().subscribe({
      next: (data: Empleado[]) => {
        this.listaEmpleados = data.filter(e => e.estado === true);
        this.cd.detectChanges();
      },
      error: (err: any) => console.error(err)
    });
  }

  abrirModalCrear() {
    this.resetFormulario();
    this.mostrarModalCrear = true;
  }

  guardarMarcacionManual() {
    const f = this.formularioManual;
    if (f.idEmpleado === 0 || !f.fecha) {
      alert('Por favor seleccione un trabajador y una fecha.');
      return;
    }

    const payload: any = {
      idEmpleado: Number(f.idEmpleado),
      fecha: f.fecha,
      horaEntrada: f.horaEntrada ? `${f.horaEntrada}:00` : null,
      horaSalida: f.horaSalida ? `${f.horaSalida}:00` : null,
      inicioDescanso: f.horaDescanso ? `${f.horaDescanso}:00` : null,
      finDescanso: f.horaRegreso ? `${f.horaRegreso}:00` : null
    };

    this.marcacionService.registrar(payload).subscribe({
      next: (res: any) => {
        alert(res.mensaje || 'Guardado con éxito.');
        this.mostrarModalCrear = false;
        this.cargarMarcaciones();
      },
      error: (err: any) => {
        const msg = err.error?.mensaje || err.error || 'Error en el servidor.';
        alert(msg);
      }
    });
  }

  verDetalle(marca: MarcacionReg) {
    this.marcacionSeleccionada = { ...marca };
    this.modoEdicion = false;
    this.mostrarModalDetalle = true;
  }

  activarEdicion() {
    this.modoEdicion = !this.modoEdicion;
  }

  verEvidencia() {
    if (this.marcacionSeleccionada.foto) {
      const base64Image = `data:image/jpeg;base64,${this.marcacionSeleccionada.foto}`;
      const nuevaPestana = window.open();
      if (nuevaPestana) {
        nuevaPestana.document.write(`
          <html>
            <head><title>Evidencia de Asistencia - Marcación #${this.marcacionSeleccionada.idMarcacion}</title></head>
            <body style="margin:0; background-color: #1a1a1a; display: flex; justify-content: center; align-items: center; height: 100vh;">
              <img src="${base64Image}" style="max-width: 90%; max-height: 90vh; border-radius: 12px; box-shadow: 0 10px 25px rgba(0,0,0,0.5);" alt="Foto Asistencia"/>
            </body>
          </html>
        `);
        nuevaPestana.document.close();
      }
    } else {
      alert('Este registro no cuenta con evidencia fotográfica en el servidor.');
    }
  }

  verUbicacion() {
    const lat = this.marcacionSeleccionada.latitud;
    const lng = this.marcacionSeleccionada.longitud;
    if (lat !== null && lat !== undefined && lng !== null && lng !== undefined) {
      window.open(`https://www.google.com/maps?q=${lat},${lng}`, '_blank');
    } else {
      alert('Esta marcación no capturó coordenadas GPS.');
    }
  }

  guardarCambiosMarcacion() {
    this.marcacionService.editar(this.marcacionSeleccionada.idMarcacion!, this.marcacionSeleccionada).subscribe({
      next: () => {
        alert('Registro corregido con éxito.');
        this.mostrarModalDetalle = false;
        this.cargarMarcaciones();
      },
      error: () => alert('Error al actualizar registro.')
    });
  }

  eliminar(id: number) {
    if (confirm('¿Desea desactivar este registro de asistencia?')) {
      this.marcacionService.eliminar(id).subscribe({
        next: () => this.cargarMarcaciones(),
        error: () => alert('Error al eliminar.')
      });
    }
  }

  resetFormulario() {
    this.formularioManual = {
      idEmpleado: 0,
      fecha: '',
      horaEntrada: '',
      horaSalida: '',
      horaDescanso: '',
      horaRegreso: ''
    };
  }

  descargarReportePDF() {
    if (this.listaMarcaciones.length === 0) {
      alert('No hay registros disponibles para exportar en este momento.');
      return;
    }

    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.setTextColor(26, 82, 118);
    doc.text('Auditoría de Asistencias - Reporte General', 14, 20);

    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    const fechaImpresion = this.datePipe.transform(new Date(), 'dd/MM/yyyy HH:mm:ss');
    doc.text(`Fecha de generación: ${fechaImpresion}`, 14, 27);

    const encabezados = [['ID', 'Trabajador', 'Fecha', 'Entrada', 'Almuerzo', 'Retorno', 'Salida']];

    const cuerpoTabla = this.listaMarcaciones.map(m => [
      m.idMarcacion || '',
      m.empleado ? `${m.empleado.nombres} ${m.empleado.apellidos}` : 'No Asignado',
      this.datePipe.transform(m.fecha, 'dd/MM/yyyy') || '',
      m.horaEntrada ? m.horaEntrada.trim().substring(0, 5) : '--:--',
      m.inicioDescanso ? m.inicioDescanso.trim().substring(0, 5) : '--:--',
      m.finDescanso ? m.finDescanso.trim().substring(0, 5) : '--:--',
      m.horaSalida ? m.horaSalida.trim().substring(0, 5) : '--:--'
    ]);

    autoTable(doc, {
      head: encabezados,
      body: cuerpoTabla,
      startY: 33,
      theme: 'striped',
      headStyles: { fillColor: [41, 128, 185], textColor: [255, 255, 255] },
      styles: { fontSize: 9, halign: 'center' },
      columnStyles: {
        1: { halign: 'left', fontStyle: 'bold' }
      }
    });

    doc.save(`Reporte_Asistencias_${this.datePipe.transform(new Date(), 'yyyyMMdd_HHmmss')}.pdf`);
  }
}
