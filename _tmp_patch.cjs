const fs=require('fs');
let s=fs.readFileSync('apps/web/src/app/(public)/seller/register/page.tsx','utf8');
s=s.replace(`import { Breadcrumbs } from "@/components/ui/Navigation";
import { DemoNotice, PageTitle } from "@/components/ui/Surface";`,
`import Image from "next/image";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { DemoNotice } from "@/components/ui/Surface";`);
s=s.replace(`<img src="/images/brand/ghanadchi-ath.png" alt="" className={styles.sellerHeroImage} />`,
`<Image src="/images/brand/ghanadchi-ath.png" alt="" fill priority sizes="100vw" className={styles.sellerHeroImage} />`);
fs.writeFileSync('apps/web/src/app/(public)/seller/register/page.tsx',s,'utf8');
console.log('ok');
