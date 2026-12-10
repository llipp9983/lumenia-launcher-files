// Generates distribution.json for Lumenia Launcher (Helios).
// usage: node gen-distribution.mjs <modsDir> <outFile>
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { execSync } from 'node:child_process'

const [modsDir, outFile] = process.argv.slice(2)
const MC = '1.21.11'
const LOADER = '0.20.1'
const REPO = 'llipp9983/lumenia-launcher-files'
const TAG = 'mods-v1'

const md5 = buf => createHash('md5').update(buf).digest('hex')
const fetchBuf = async url => {
    const r = await fetch(url)
    if (!r.ok) throw new Error(`${r.status} ${url}`)
    return Buffer.from(await r.arrayBuffer())
}
const mavenPath = name => {
    const [g, a, v] = name.split(':')
    return `${g.replace(/\./g, '/')}/${a}/${v}/${a}-${v}.jar`
}

// --- Fabric loader ---
const profileUrl = `https://meta.fabricmc.net/v2/versions/loader/${MC}/${LOADER}/profile/json`
const profileBuf = await fetchBuf(profileUrl)
const profile = JSON.parse(profileBuf.toString('utf8'))

let loaderModule = null
const libModules = []
for (const lib of profile.libraries) {
    const url = lib.url.replace(/\/?$/, '/') + mavenPath(lib.name)
    const buf = await fetchBuf(url)
    const mod = {
        id: lib.name,
        name: lib.name.split(':')[1],
        type: 'Library',
        artifact: { size: buf.length, MD5: md5(buf), url }
    }
    if (lib.name.startsWith('net.fabricmc:fabric-loader:')) {
        loaderModule = { ...mod, name: `Fabric Loader ${LOADER}`, type: 'Fabric' }
    } else {
        libModules.push(mod)
    }
}
loaderModule.subModules = [
    {
        id: profile.id,
        name: 'Fabric Version Manifest',
        type: 'VersionManifest',
        artifact: { size: profileBuf.length, MD5: md5(profileBuf), url: profileUrl }
    },
    ...libModules
]

// --- Mods (from GitHub release assets) ---
const assets = JSON.parse(execSync(`gh api repos/${REPO}/releases/tags/${TAG} --jq ".assets"`).toString())
const urlByName = Object.fromEntries(assets.map(a => [a.name, a.browser_download_url]))

const mods = readdirSync(modsDir).filter(f => f.endsWith('.jar')).sort().map(f => {
    const buf = readFileSync(join(modsDir, f))
    const url = urlByName[f]
    if (!url) throw new Error(`asset missing in release: ${f}`)
    const slug = f.replace(/\.jar$/, '').replace(/[^A-Za-z0-9_.-]/g, '-')
    return {
        id: `lumenia.mods:${slug}:${TAG}@jar`,
        name: f.replace(/\.jar$/, ''),
        type: 'FabricMod',
        required: { value: true, def: true },
        artifact: { size: buf.length, MD5: md5(buf), url }
    }
})

const distribution = {
    version: '1.0.0',
    rss: '',
    servers: [
        {
            id: 'lumenia',
            name: '루메니아',
            description: '루메니아 마인크래프트 서버',
            icon: `https://raw.githubusercontent.com/${REPO}/main/icon.png`,
            version: '1.0.0',
            address: 'localhost:25565', // TODO: 실제 서버 주소로 교체
            minecraftVersion: MC,
            mainServer: true,
            autoconnect: false,
            javaOptions: { supported: '>=25', suggestedMajor: 25 },
            modules: [loaderModule, ...mods]
        }
    ]
}

writeFileSync(outFile, JSON.stringify(distribution, null, 2) + '\n')
console.log(`wrote ${outFile}: loader libs=${libModules.length}, mods=${mods.length}`)
