'use client';

interface SellerStatCardProps {
    label: string;
    value: string | number;
    icon: React.ReactNode;
    accent?: 'default' | 'green' | 'red' | 'blue' | 'orange';
    subtitle?: string;
}

const accentMap = {
    default: { bg: 'bg-gray-100', icon: 'text-gray-500', border: 'border-gray-200' },
    green: { bg: 'bg-emerald-50', icon: 'text-emerald-600', border: 'border-emerald-100' },
    red: { bg: 'bg-red-50', icon: 'text-red-600', border: 'border-red-100' },
    blue: { bg: 'bg-blue-50', icon: 'text-blue-600', border: 'border-blue-100' },
    orange: { bg: 'bg-orange-50', icon: 'text-orange-600', border: 'border-orange-100' },
};

export default function SellerStatCard({
    label,
    value,
    icon,
    accent = 'default',
    subtitle,
}: SellerStatCardProps) {
    const styles = accentMap[accent];

    return (
        <div className="rounded-xl border border-gray-200 bg-white p-6">
            <div className="mb-2 flex items-center justify-between gap-4">
                <p className="text-sm font-medium text-gray-600">{label}</p>
                <span className={styles.icon}>{icon}</span>
            </div>
            <p className="text-2xl font-bold text-gray-900">{value}</p>
            {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
        </div>
    );
}
