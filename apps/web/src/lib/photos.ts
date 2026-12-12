// Fotos locales de producto en public/productos/*.jpg (800x600 JPEG optimizado, sin CDN externo).
// Combina fotografía editorial generada localmente para esta demo y fotos libres verificadas de Wikimedia Commons.
// Se usan cuando la API no trae photo_url. Clave: nombre del producto del catálogo (ver data/seed/generate.py).
export interface ProductPhotoMeta {
  file: string
  license: string
  author: string
  sourceUrl?: string
}

export const PRODUCT_PHOTOS: Record<string, ProductPhotoMeta> = {
  "Tomates de la huerta": { file: "productos/tomates-huerta.jpg", license: "Demo (generada localmente)", author: "Mercat-Conect Demo" },
  "Naranjas de Valencia": { file: "productos/naranjas.jpg", license: "Demo (generada localmente)", author: "Mercat-Conect Demo" },
  "Fresas": { file: "productos/fresas.jpg", license: "CC0", author: "veeterzy veeterzy", sourceUrl: "https://commons.wikimedia.org/wiki/File:Collection_of_strawberry_(Unsplash).jpg" },
  "Plátanos": { file: "productos/platanos.jpg", license: "CC BY-SA 4.0", author: "PattayaPatrol", sourceUrl: "https://commons.wikimedia.org/wiki/File:DFC_4184_Bunches_of_ripe_bananas_neatly_arranged_at_a_bustling_market_stall_ready_for_shoppers.jpg" },
  "Uvas": { file: "productos/uvas.jpg", license: "CC BY-SA 4.0", author: "PattayaPatrol", sourceUrl: "https://commons.wikimedia.org/wiki/File:DFC_6115_Sun-ripened_red_grapes_packed_tight_in_luscious_clusters_ready_to_be_enjoyed.jpg" },
  "Kakis": { file: "productos/kakis.jpg", license: "CC0", author: "Retired electrician", sourceUrl: "https://commons.wikimedia.org/wiki/File:Moscow,_seasonal_persimmons,_Nov_2025_10.jpg" },
  "Mandarinas": { file: "productos/mandarinas.jpg", license: "CC BY-SA 4.0", author: "Jacek Halicki", sourceUrl: "https://commons.wikimedia.org/wiki/File:2023_Mandarynki.jpg" },
  "Granadas": { file: "productos/granadas.jpg", license: "CC BY-SA 4.0", author: "Ivar Leidus", sourceUrl: "https://commons.wikimedia.org/wiki/File:Pomegranate_fruit_-_whole_and_piece_with_arils.jpg" },
  "Lechuga": { file: "productos/lechuga.jpg", license: "Demo (generada localmente)", author: "Mercat-Conect Demo" },
  "Pimientos rojos": { file: "productos/pimientos.jpg", license: "Demo (generada localmente)", author: "Mercat-Conect Demo" },
  "Calabacines": { file: "productos/calabacines.jpg", license: "Demo (generada localmente)", author: "Mercat-Conect Demo" },
  "Espinacas": { file: "productos/espinacas.jpg", license: "CC BY 3.0", author: "Nillerdk", sourceUrl: "https://commons.wikimedia.org/wiki/File:Spinach_leaves.jpg" },
  "Cebollas": { file: "productos/cebollas.jpg", license: "Public domain", author: "Jon Sullivan", sourceUrl: "https://commons.wikimedia.org/wiki/File:Yellow_onions_vegetables.jpg" },
  "Alcachofas": { file: "productos/alcachofas.jpg", license: "CC BY 2.0", author: "Jeremy Keith from Brighton & Hove, United Kingdom", sourceUrl: "https://commons.wikimedia.org/wiki/File:Artichokes_(4701356726).jpg" },
  "Merluza": { file: "productos/merluza.jpg", license: "Demo (generada localmente)", author: "Mercat-Conect Demo" },
  "Gambas": { file: "productos/gambas.jpg", license: "Demo (generada localmente)", author: "Mercat-Conect Demo" },
  "Sardinas": { file: "productos/sardinas.jpg", license: "CC BY-SA 4.0", author: "Daniel Ventura", sourceUrl: "https://commons.wikimedia.org/wiki/File:Sardin_from_sardegna_1.jpg" },
  "Mejillones": { file: "productos/mejillones.jpg", license: "CC BY 4.0", author: "Lionel Dégremont", sourceUrl: "https://commons.wikimedia.org/wiki/File:Blue_mussel_(Ifremer_00617-72906_-_28834).jpg" },
  "Dorada": { file: "productos/dorada.jpg", license: "CC BY-SA 4.0", author: "Daniel Ventura", sourceUrl: "https://commons.wikimedia.org/wiki/File:Sparus_aurata_at_Cagliari_market.jpg" },
  "Pollo troceado": { file: "productos/pollo.jpg", license: "CC BY-SA 4.0", author: "Baoothersks", sourceUrl: "https://commons.wikimedia.org/wiki/File:Raw_leg_chicken_quarters.jpg" },
  "Pechuga de pollo": { file: "productos/pechuga-pollo.jpg", license: "CC0", author: "kakyusei", sourceUrl: "https://commons.wikimedia.org/wiki/File:Raw_chicken_slices.jpg" },
  "Longaniza": { file: "productos/longaniza.jpg", license: "CC BY 4.0", author: "Juan Emilio Prades Bel", sourceUrl: "https://commons.wikimedia.org/wiki/File:Longanizas_frescas._Embutidos_frescos_para_asar.jpg" },
  "Ternera picada": { file: "productos/ternera.jpg", license: "CC BY-SA 3.0", author: "Rainer Zenz", sourceUrl: "https://commons.wikimedia.org/wiki/File:Hackfleisch-1.jpg" },
  "Costillas de cerdo": { file: "productos/costillas.jpg", license: "CC0", author: "Fumikas Sagisavas", sourceUrl: "https://commons.wikimedia.org/wiki/File:Pork_ribs_(1).jpg" },
  "Barra de pan": { file: "productos/barra-pan.jpg", license: "CC BY-SA 3.0", author: "Nick Thweatt", sourceUrl: "https://commons.wikimedia.org/wiki/File:Baguettes,_Paris,_France_-_panoramio.jpg" },
  "Hogaza de espelta": { file: "productos/hogaza.jpg", license: "CC BY 4.0", author: "Agelaia", sourceUrl: "https://commons.wikimedia.org/wiki/File:Sourdough_Bread_Loaf.jpg" },
  "Bollería surtida": { file: "productos/bolleria.jpg", license: "CC BY-SA 4.0", author: "Иван", sourceUrl: "https://commons.wikimedia.org/wiki/File:Croissants_Bulpek_2020.jpg" },
  "Coca de llanda": { file: "productos/coca.jpg", license: "CC BY-SA 4.0", author: "Francesc Fort", sourceUrl: "https://commons.wikimedia.org/wiki/File:Tall_de_coca_de_llanda.jpg" },
  "Jamón serrano loncheado": { file: "productos/jamon.jpg", license: "Demo (generada localmente)", author: "Mercat-Conect Demo" },
  "Queso curado": { file: "productos/queso.jpg", license: "Demo (generada localmente)", author: "Mercat-Conect Demo" },
  "Sobrasada": { file: "productos/sobrasada.jpg", license: "Public domain", author: "Slastic", sourceUrl: "https://commons.wikimedia.org/wiki/File:Sobrassada_en_budell_natural.jpg" },
  "Fuet": { file: "productos/fuet.jpg", license: "CC BY 3.0", author: "Tamorlan", sourceUrl: "https://commons.wikimedia.org/wiki/File:Fuet_-_apilamiento.jpg" },
  "Leche fresca": { file: "productos/leche.jpg", license: "CC BY-SA 3.0", author: "Janine Chedid", sourceUrl: "https://commons.wikimedia.org/wiki/File:Glass_of_milk_on_tablecloth.jpg" },
  "Yogur artesano": { file: "productos/yogur.jpg", license: "CC0", author: "Alabama Extension", sourceUrl: "https://commons.wikimedia.org/wiki/File:Plain_Yogurt.jpg" },
  "Requesón": { file: "productos/requeson.jpg", license: "CC BY 2.0", author: "Paoletta S.", sourceUrl: "https://commons.wikimedia.org/wiki/File:Ricotta_salata_e_zucchina.jpg" },
  "Mató": { file: "productos/mato.jpg", license: "CC BY-SA 4.0", author: "Eabayar", sourceUrl: "https://commons.wikimedia.org/wiki/File:Mat%C3%B3.jpg" },
  "Garbanzos cocidos": { file: "productos/garbanzos.jpg", license: "Demo (generada localmente)", author: "Mercat-Conect Demo" },
  "Arroz bomba": { file: "productos/arroz.jpg", license: "Demo (generada localmente)", author: "Mercat-Conect Demo" },
  "Almendras": { file: "productos/almendras.jpg", license: "CC BY-SA 4.0", author: "Ivar Leidus", sourceUrl: "https://commons.wikimedia.org/wiki/File:Almonds_-_in_shell,_shell_cracked_open,_shelled,_blanched.jpg" },
  "Pasas": { file: "productos/pasas.jpg", license: "Demo (generada localmente)", author: "Mercat-Conect Demo" },
  "Lentejas": { file: "productos/lentejas.jpg", license: "CC0", author: "Fumikas Sagisavas", sourceUrl: "https://commons.wikimedia.org/wiki/File:Red_lentils_(1).jpg" },
}

export function productPhoto(name: string): string | null {
  const p = PRODUCT_PHOTOS[name] ?? PRODUCT_PHOTOS[name.trim()]
  return p ? `${import.meta.env.BASE_URL}${p.file}` : null
}
