/**
 * Compat: el picker de ubicación pasó a OpenStreetMap + Leaflet (sin API key).
 * Se mantiene el nombre exportado para no romper imports existentes.
 */
export {
  MapLocationPicker as GoogleMapLocationPicker,
  type MapLocationPickerProps as GoogleMapLocationPickerProps,
} from './MapLocationPicker'
