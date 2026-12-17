import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { readFile } from 'node:fs/promises'
import { sql } from 'drizzle-orm'
import { countries } from './schema.js'

export const connect = (connectionString: string) =>
  drizzle({ connection: { connectionString, connectionTimeoutMillis: 5000 } })
export type Database = ReturnType<typeof connect>

const continents: Record<string, string> = {
  Africa:
    'ZWE ZMB SHN UGA TUN TGO TZA SWZ SDS SDN ZAF SOM SOL SLE SYC SEN STP RWA NGA NER NAM MOZ MAR SAH MUS MRT MLI MWI MDG LBY LBR LSO KEN GNB GIN GHA GMB GAB ETH ERI GNQ EGY DJI CIV COD COG COM TCD CAF CPV CMR BDI BFA BWA BEN AGO DZA',
  Asia: 'YEM VNM UZB IOT ARE TKM TUR TLS THA TJK TWN SYR LKA KOR SGP SAU QAT PHL PAK OMN PRK NPL MNG MDV MYS LBN LAO KGZ KWT KAZ JOR JPN ISR PSX IRQ IRN IDN IND GEO CYN CYP CHN MAC HKG KHM MMR BRN BTN BGD BHR AZE ARM AFG KAS',
  Europe:
    'VAT JEY GGY IMN GBR UKR CHE SWE ESP SVK SVN SRB SMR RUS ROU PRT POL NOR NLD MNE MDA MCO MLT MKD LUX LTU LIE LVA KOS ITA IRL ISL HUN GRC DEU FRA ALD FIN EST FRO DNK CZE HRV BGR BIH BEL BLR AUT AND ALB',
  'North America':
    'VIR PRI USA AIA CYM BMU VGB TCA MSR TTO VCT LCA KNA PAN NIC ABW CUW MEX JAM HND HTI GTM GRD SPM MAF BLM SLV DOM DMA GRL CUB CRI CAN BLZ BRB BHS ATG SXM',
  'South America': 'VEN URY SGS FLK SUR PER PRY GUY ECU COL CHL BRA BOL ARG',
  Oceania:
    'VUT FSM MHL MNP GUM ASM PCN TON SLB WSM PNG PLW NZL NIU COK NRU KIR WLF PYF NCL FJI AUS IOA NFK ATC TUV',
  Antarctica: 'ATF HMD ATA',
}
export async function initialize(db: Database) {
  await migrate(db, { migrationsFolder: 'server/migrations' })
  const map = JSON.parse(await readFile('public/geo/countries.json', 'utf8')) as {
    features: { properties: { code: string; name: string } }[]
  }
  const regions = new Map(
    Object.entries(continents).flatMap(([region, codes]) =>
      codes.split(' ').map((code) => [code, region] as const),
    ),
  )
  const rows = map.features.map(({ properties: { code, name } }) => {
    const continent = regions.get(code)
    if (!continent) throw Error('Missing continent for ' + code)
    return { code, name, continent }
  })
  await db
    .insert(countries)
    .values(rows)
    .onConflictDoUpdate({
      target: countries.code,
      set: { name: sql`excluded.name`, continent: sql`excluded.continent` },
    })
}
