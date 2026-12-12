/**
 * Compat: geocodificación pasó a OpenStreetMap vía API (`/geo/search`).
 * Mantener estos nombres evita romper imports de ficha cliente.
 */
export {
  geocodeDistritoCliente,
  geocodeDomicilioCliente,
  geocodeUbicacion,
} from './clienteGeocode'
