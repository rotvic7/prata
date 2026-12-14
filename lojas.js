// Base de estabelecimentos. Nomes verificados em fontes públicas; a forma exata no extrato é aproximada.
// Cada linha: [expressão sobre a descrição limpa, nome legível, categoria]
(function (root) {
  'use strict';
  const LOJAS = [
    // mercado
    [/\bCOMPER\b/, 'Comper', 'mercado'], [/\bFORT ATACADISTA\b/, 'Fort Atacadista', 'mercado'],
    [/\bBIG ?BOX\b/, 'Big Box', 'mercado'], [/\bULTRA ?BOX\b/, 'Ultrabox', 'mercado'],
    [/\bATACADAO DIA A DIA\b/, 'Atacadão Dia a Dia', 'mercado'], [/\bASSAI\b/, 'Assaí Atacadista', 'mercado'],
    [/\bATACADAO( S ?A)?( \d+)?( (BRASILIA|TAGUATINGA|CEILANDIA|SAMAMBAIA|GAMA|GUARA|BR|DF))*$/, 'Atacadão', 'mercado'],
    [/\bCARREFOUR\b/, 'Carrefour', 'mercado'], [/\bPAO DE ACUCAR\b/, 'Pão de Açúcar', 'mercado'],
    [/\bEXTRA (HIPER|SUPER|MERCADO)/, 'Extra', 'mercado'], [/\bSAM'?S CLUB\b/, "Sam's Club", 'mercado'],
    [/\bSUPERMERCADOS? BH\b/, 'Supermercados BH', 'mercado'], [/\b(MIX MATEUS|MATEUS SUPERMERCADOS?)\b/, 'Grupo Mateus', 'mercado'],
    [/\bMUFFATO\b/, 'Muffato', 'mercado'], [/\bOBA HORTIFRUTI\b/, 'Oba Hortifruti', 'mercado'],
    // comida pronta
    [/^IFOOD\b/, 'iFood', 'ifood'], [/\bUBER ?\*? ?EATS\b/, 'Uber Eats', 'delivery'], [/\bRAPPI\b/, 'Rappi', 'delivery'],
    [/\bZE DELIVERY\b/, 'Zé Delivery', 'delivery'], [/\b(MC ?DONALD'?S?|ARCOS DOURADOS)\b/, "McDonald's", 'delivery'],
    [/\b(BURGER KING|BK BRASIL)\b/, 'Burger King', 'delivery'], [/\bHABIB'?S\b/, "Habib's", 'delivery'],
    [/\bSUBWAY\b/, 'Subway', 'delivery'], [/\bGIRAFFAS\b/, 'Giraffas', 'delivery'], [/\bOUTBACK\b/, 'Outback', 'delivery'],
    [/\bDOMINO'?S( PIZZA)?\b/, "Domino's", 'delivery'], [/\bSTARBUCKS\b/, 'Starbucks', 'delivery'],
    // transporte
    [/\bUBER\b/, 'Uber', 'transporte'], [/\b99 ?(APP|POP|TAXI|TECNOLOGIA)\b|^99 99\b/, '99', 'transporte'],
    [/\bSEM PARAR\b/, 'Sem Parar', 'transporte'], [/\bVELOE\b/, 'Veloe', 'transporte'], [/\bCONECTCAR\b/, 'ConectCar', 'transporte'],
    [/\bSHELL( BOX)?\b/, 'Shell', 'transporte'], [/\bIPIRANGA\b/, 'Ipiranga', 'transporte'], [/\bGASOLLINE\b/, 'Gasolline', 'transporte'],
    // anúncios
    [/\b(FACEBK|FACEBOOK ADS|META ADS|META PLATFORMS)\b/, 'Meta Ads', 'anuncios'], [/\bGOOGLE ?(ADS|ADWORDS)\b/, 'Google Ads', 'anuncios'],
    [/\bTIK ?TOK ?(ADS|FOR BUSINESS)\b/, 'TikTok Ads', 'anuncios'], [/\bLINKEDIN ADS\b/, 'LinkedIn Ads', 'anuncios'],
    [/\bPINTEREST ADS\b/, 'Pinterest Ads', 'anuncios'], [/\bKWAI ADS\b/, 'Kwai Ads', 'anuncios'],
    // assinaturas
    [/\b(AMAZON ?PRIME|PRIME ?VIDEO)\b/, 'Amazon Prime', 'assinaturas'], [/\bNETFLIX\b/, 'Netflix', 'assinaturas'],
    [/\bSPOTIFY\b/, 'Spotify', 'assinaturas'], [/\bDISNEY ?PLUS\b/, 'Disney+', 'assinaturas'], [/HBO ?MAX\b/, 'HBO Max', 'assinaturas'],
    [/\bGLOBOPLAY\b/, 'Globoplay', 'assinaturas'], [/\bYOUTUBE ?(PREMIUM|MUSIC)/, 'YouTube Premium', 'assinaturas'],
    [/\bGOOGLE ?ONE\b/, 'Google One', 'assinaturas'], [/\bAPPLE\.?COM\b|\bICLOUD\b/, 'Apple', 'assinaturas'],
    [/\b(OPENAI|CHATGPT)\b/, 'ChatGPT', 'assinaturas'], [/\b(ANTHROPIC|CLAUDE\.?AI|CLAUDE (PRO|MAX|SUBSCR\w*))\b/, 'Claude', 'assinaturas'],
    [/\bFIGMA\b/, 'Figma', 'assinaturas'], [/\bCANVA\b/, 'Canva', 'assinaturas'], [/\bNOTION\b/, 'Notion', 'assinaturas'],
    [/\bDEEZER\b/, 'Deezer', 'assinaturas'], [/\bCRUNCHYROLL\b/, 'Crunchyroll', 'assinaturas'],
    // negócio
    [/\b(AMAZON WEB SERVICES|AWS)\b/, 'Amazon Web Services', 'trabalho'],
    // compras
    [/\bMERCADO ?LIVRE\b/, 'Mercado Livre', 'compras'], [/\b(AMAZON|AMZN)\b/, 'Amazon', 'compras'], [/\bSHOPEE\b/, 'Shopee', 'compras'],
    [/\b(MAGALU|MAGAZINE LUIZA)\b/, 'Magalu', 'compras'], [/\bALIEXPRESS\b/, 'AliExpress', 'compras'], [/\bSHEIN\b/, 'Shein', 'compras'],
    [/\bTEMU\b/, 'Temu', 'compras'], [/\bAMERICANAS\b/, 'Americanas', 'compras'], [/\bRENNER\b/, 'Renner', 'compras'],
    [/\bRIACHUELO\b/, 'Riachuelo', 'compras'], [/\bC&A\b/, 'C&A', 'compras'], [/\bLEROY MERLIN\b/, 'Leroy Merlin', 'compras'],
    [/\bKABUM\b/, 'KaBuM', 'compras'], [/\bDECATHLON\b/, 'Decathlon', 'compras'], [/\bCASAS BAHIA\b/, 'Casas Bahia', 'compras'],
    // saúde
    [/\bDROGASIL\b/, 'Drogasil', 'saude'], [/\bDROGA ?RAIA\b/, 'Droga Raia', 'saude'], [/\bDROGARIAS? PACHECO\b/, 'Drogarias Pacheco', 'saude'],
    [/\bDROGARIA SAO PAULO\b/, 'Drogaria São Paulo', 'saude'], [/\bPAGUE MENOS\b/, 'Pague Menos', 'saude'],
    [/\bDROGARIA ROSARIO\b/, 'Drogaria Rosário', 'saude'], [/\bDROGAFUJI\b/, 'Drogafuji', 'saude'], [/\bDROGACENTER\b/, 'Drogacenter', 'saude'],
    [/\bSMART ?FIT\b/, 'Smart Fit', 'saude'], [/\bBLUEFIT\b/, 'Bluefit', 'saude'], [/\b(WELLHUB|GYMPASS)\b/, 'Wellhub', 'saude'],
    [/\bTOTALPASS\b/, 'TotalPass', 'saude'], [/\bUNIMED\b/, 'Unimed', 'saude'],
    // pets
    [/\bPETZ\b/, 'Petz', 'pets'], [/\bCOBASI\b/, 'Cobasi', 'pets'], [/\bPETLOVE\b/, 'Petlove', 'pets'],
    // contas. Claro, Vivo e Tim também são palavras comuns: só com outra palavra de telefonia, ou sozinhas.
    [/\bNEOENERGIA\b/, 'Neoenergia', 'contas'], [/\bCAESB\b/, 'Caesb', 'contas'], [/\bENEL\b/, 'Enel', 'contas'], [/\bCEMIG\b/, 'Cemig', 'contas'], [/\bSABESP\b/, 'Sabesp', 'contas'],
    [/^CLARO( S ?\/?A| NET| MOVEL| INTERNET| FLEX| TV| CELULAR| PRE| POS| CONTROLE)+\b|^CLARO$/, 'Claro', 'contas'],
    [/^VIVO( S ?\/?A| CELULAR| FIBRA| MOVEL| INTERNET| EASY| POS| PRE| CONTROLE)+\b|^VIVO$|\bTELEFONICA BRASIL\b/, 'Vivo', 'contas'],
    [/^TIM( S ?\/?A| CELULAR| BRASIL| LIVE| CONTROLE| PRE| POS)+\b|^TIM$/, 'TIM', 'contas'],
    // lazer e estudo
    [/\bCINEMARK\b/, 'Cinemark', 'lazer'], [/\bKINOPLEX\b/, 'Kinoplex', 'lazer'], [/\bCINEPOLIS\b/, 'Cinépolis', 'lazer'],
    [/\bINGRESSO\.?COM\b/, 'Ingresso.com', 'lazer'], [/\bSYMPLA\b/, 'Sympla', 'lazer'], [/\bSTEAM ?(GAMES|POWERED|PURCHASE)\b/, 'Steam', 'lazer'],
    [/\bPLAYSTATION\b/, 'PlayStation', 'lazer'], [/\bXBOX\b/, 'Xbox', 'lazer'], [/\bUDEMY\b/, 'Udemy', 'educacao'], [/\bALURA\b/, 'Alura', 'educacao']
  ];
  // Forte: a palavra só existe naquele tipo de lugar, então dispensa revisão.
  const FORTES = [
    [/VETERINARI|\bPET ?SHOP\b/, 'pets'],
    [/\b(SUPERMERCADOS?|HIPERMERCADO|HORTIFRUTI|ATACADISTA)\b/, 'mercado'],
    [/\b(DROGARIAS?|FARMACIAS?|HOSPITAL|LABORATORIO|ODONTOLOGIA|ACADEMIA)\b/, 'saude'],
    [/\b(PADARIA|PANIFICADORA|RESTAURANTE|PIZZARIA|LANCHONETE|HAMBURGUERIA|SORVETERIA|CHURRASCARIA|CAFETERIA)\b|LANCHES\b/, 'delivery'],
    [/\b(AUTO POSTO|COMBUSTIVEIS|ESTACIONAMENTO)\b/, 'transporte'],
    [/\b(CONDOMINIO|ALUGUEL|IPTU)\b/, 'moradia'],
    [/\b(FACULDADE|UNIVERSIDADE)\b/, 'educacao'],
    [/\bCINEMA\b/, 'lazer'], [/\bENERGIA ELETRICA\b/, 'contas']
  ];
  // Fraca: sugere, mas a pessoa confere. Terceiro campo: a pista, quando a palavra sozinha engana.
  const FRACAS = [
    [/\bPOSTO DE SAUDE\b|\bVACINA/, 'saude', 'vacina ou posto de saúde'],
    [/\bMERCADO PAGO\b/, 'transferencia', 'Mercado Pago é carteira, e não supermercado'],
    [/\b(MERCADO|MERCADINHO|MERCEARIA|ATACADO|SACOLAO|ACOUGUE|DIA A DIA|SUPER ADEGA|TATICO|CAIQUE|DONA DE CASA)\b/, 'mercado'],
    [/\bPOSTO\b/, 'transporte'], [/\b(BAR|PUB|BOTECO|CERVEJARIA)\b/, 'lazer'],
    [/\b(CAFE|BURGER|PIZZA|SUSHI|ACAI|GRILL|LANCHE|CHOPP|FOOD|CONFEITARIA|DOCERIA)\b/, 'delivery'],
    [/\b(SEG AUTO|SEGURO AUTO|OFICINA|AUTO PECAS|AUTO CENTER|LAVA ?JATO|PEDAGIO|DETRAN|IPVA)\b/, 'transporte'],
    [/\b(BARBEARIA|SALAO|CLINICA|OTICA|DENTISTA|PSICOLOG\w*)\b/, 'saude'], [/\bIMOBILIARIA\b/, 'moradia'],
    [/\bCEA\b/, 'compras', 'pode ser a C&A'], [/\b(MODAS?|CALCADOS|MAGAZINE|PAPELARIA|LOJAS?)\b/, 'compras'],
    [/\b(ESCOLA|CURSO|LIVRARIA|HOTMART|KIWIFY)\b/, 'educacao'], [/\b(INTERNET|TELECOM|FIBRA)\b/, 'contas'],
    [/\b(HOTEL|POUSADA|AIRBNB|BOOKING|LATAM)\b/, 'lazer', 'viagem']
  ];
  const api = { LOJAS, FORTES, FRACAS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Lojas = api;
})(typeof window !== 'undefined' ? window : globalThis);
