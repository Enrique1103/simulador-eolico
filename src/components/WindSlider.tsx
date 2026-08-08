interface Props {
  viento: number;
  onChange: (v: number) => void;
}

export default function WindSlider({ viento, onChange }: Props) {
  return (
    <div className="panel wind-slider">
      <label htmlFor="viento">Velocidad de viento</label>
      <input
        id="viento"
        type="range"
        min={0}
        max={25}
        step={0.1}
        value={viento}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="wind-value">{viento.toFixed(1)} m/s</span>
    </div>
  );
}
