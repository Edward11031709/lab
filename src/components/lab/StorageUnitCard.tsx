import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useLanguage } from '@/contexts/LanguageContext';
import { StorageUnit, STORAGE_UNIT_META } from '@/lib/storage';

interface StorageUnitCardProps {
  unit: StorageUnit;
  labName?: string;
  onClick: () => void;
}

const StorageUnitCard = ({ unit, labName, onClick }: StorageUnitCardProps) => {
  const { lang } = useLanguage();
  const meta = STORAGE_UNIT_META[unit.unit_type];

  return (
    <Card
      className="cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5"
      onClick={onClick}
    >
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base">{unit.name}</CardTitle>
            <CardDescription className="mt-1">
              {(lang === 'zh' ? meta.zh : meta.en)}
              {labName ? ` · ${labName}` : ''}
            </CardDescription>
          </div>
          <span className="text-2xl" aria-hidden>
            {meta.icon}
          </span>
        </div>
      </CardHeader>
    </Card>
  );
};

export default StorageUnitCard;