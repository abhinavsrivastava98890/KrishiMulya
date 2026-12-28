import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatInr } from './arbitrageCopy';

function shortenLabel(opp) {
  const crop = opp.commodity.split('(')[0].trim().slice(0, 8);
  const to = opp.sellDistrict.split('(')[0].trim().slice(0, 8);
  return `${crop} · ${to}`;
}

export function SpreadVsCostChart({ opportunities = [], t }) {
  const data = opportunities
    .filter((o) => !o.isOutlier)
    .slice(0, 8)
    .map((o) => ({
      label: shortenLabel(o),
      fullTitle: `${o.commodity}: ${o.buyMarket} → ${o.sellMarket}`,
      net: Math.max(0, o.netSpreadPerQ),
      netRaw: o.netSpreadPerQ,
      transport: o.transportPerQ,
      fees: o.feesPerQ,
      spoilage: o.spoilagePerQ,
      gross: o.grossSpreadPerQ,
    }));

  if (!data.length) return null;

  return (
    <div className="dashboard-card flex h-full flex-col p-5">
      <div>
        <h3 className="font-headline text-[16px] font-semibold text-primary">{t.chartTitle}</h3>
        <p className="mt-0.5 text-[12px] text-on-surface-variant">{t.chartSubtitle}</p>
      </div>

      <div className="mt-4 h-[290px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 6, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E1E7DA" horizontal={false} />
            <XAxis
              type="number"
              tickFormatter={(v) => `₹${v}`}
              tick={{ fill: '#536559', fontSize: 11, fontFamily: 'Source Code Pro, monospace' }}
              axisLine={{ stroke: '#D9E1D4' }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={126}
              tick={{ fill: '#183928', fontSize: 10.5 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: 'rgba(231, 240, 223, 0.35)' }}
              contentStyle={{
                borderRadius: '14px',
                border: '1px solid #D9E1D4',
                boxShadow: '0 10px 26px -10px rgba(24,57,40,0.2)',
                fontSize: '12px',
              }}
              labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullTitle || _label}
              formatter={(value, name, props) => {
                if (name === t.netProfit && props?.payload?.netRaw < 0) {
                  return [`${formatInr(props.payload.netRaw)}/q`, name];
                }
                return [`${formatInr(value)}/q`, name];
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: '11.5px', paddingTop: '8px' }}
              iconType="circle"
              iconSize={8}
            />
            <Bar dataKey="transport" stackId="a" name={t.transport} fill="#D97706" radius={[0, 0, 0, 0]} />
            <Bar dataKey="fees" stackId="a" name={t.fees} fill="#4B6356" />
            <Bar dataKey="spoilage" stackId="a" name={t.spoilage} fill="#B42318" />
            <Bar dataKey="net" stackId="a" name={t.netProfit} fill="#4A8C3C" radius={[0, 6, 6, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
