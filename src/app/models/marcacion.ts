export interface Marcacion {
  idMarcacion: number;
  idEmpleado: number;
  fecha: string;
  horaEntrada?: string;
  horaSalida?: string;
  inicioDescanso?: string;
  finDescanso?: string;
  latitud?: number;
  longitud?: number;
  foto?: string;
  estado: boolean;
}
