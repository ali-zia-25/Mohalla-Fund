import {chromium} from 'playwright'
import AxeBuilder from '@axe-core/playwright'
const b=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
const c=await b.newContext();const p=await c.newPage();await p.goto('http://127.0.0.1:5173/login');await p.evaluate(()=>localStorage.setItem('mf.user',JSON.stringify('ayesha')));await p.goto('http://127.0.0.1:5173/app');const r=await new AxeBuilder({page:p}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();for(const v of r.violations)for(const n of v.nodes)console.log(v.id,JSON.stringify(n.target),n.failureSummary);await b.close()
