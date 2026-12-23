import './AdminLayout.css';

// ApexCharts and MUI parse literal colors to calculate shades and opacity.
const styles = getComputedStyle(document.documentElement);
export const brandColor = (name) => styles.getPropertyValue(`--kido-${name}`).trim();
