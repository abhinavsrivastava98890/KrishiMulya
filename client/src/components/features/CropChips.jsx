import { useLanguage } from '../../context/LanguageContext';

export function CropChips({ crops, selectedSlug, onSelect }) {
  const { lang } = useLanguage();

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 no-scrollbar">
      {crops.map((crop) => {
        const active = crop.slug === selectedSlug;
        return (
          <button
            key={crop.slug}
            type="button"
            onClick={() => onSelect(crop.slug)}
            aria-pressed={active}
            className={`inline-flex items-center gap-2 shrink-0 min-h-[40px] pl-1.5 pr-3.5 py-1 rounded-full font-label text-label-lg transition-colors ${
              active
                ? 'bg-primary text-on-primary shadow-sm'
                : 'bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low'
            }`}
          >
            <img
              src={crop.icon_url}
              alt={crop.name_en}
              className="w-7 h-7 rounded-full object-cover bg-surface-container-lowest"
            />
            <span>{lang === 'hi' ? crop.name_hi : crop.name_en}</span>
          </button>
        );
      })}
    </div>
  );
}
