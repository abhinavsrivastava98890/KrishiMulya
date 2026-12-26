import { useLanguage } from '../../context/LanguageContext';

export function CropChips({ crops, selectedSlug, onSelect }) {
  const { lang } = useLanguage();

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 no-scrollbar lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
      {crops.map((crop) => {
        const active = crop.slug === selectedSlug;
        return (
          <button
            key={crop.slug}
            type="button"
            onClick={() => onSelect(crop.slug)}
            aria-pressed={active}
            className={`inline-flex items-center gap-2 shrink-0 min-h-[40px] pl-1.5 pr-3.5 py-1 rounded-full font-label text-label-sm transition-all ${
              active
                ? 'bg-primary text-on-primary shadow-pill border border-primary'
                : 'bg-white text-on-surface border border-primary/10 shadow-card-soft hover:bg-sprout/40'
            }`}
          >
            <img
              src={crop.icon_url}
              alt={crop.name_en}
              className="w-7 h-7 rounded-full object-cover bg-oat/70 border border-white/60"
            />
            <span>{lang === 'hi' ? crop.name_hi : crop.name_en}</span>
          </button>
        );
      })}
    </div>
  );
}
