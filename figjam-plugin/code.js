if (figma.editorType !== "figjam"){
  figma.closePlugin("FigJam 보드에서 실행해 주세요.");
} else {
  figma.showUI(__html__, {width:960,height:680,themeColors:true});
  figma.ui.onmessage = exportMap;
}

let exporting = false;
async function exportMap(msg){
  if (msg?.type !== "export" || typeof msg.request !== "string" || exporting) return;
  exporting = true;
  const created = [];
  const page = figma.currentPage;
  try {
    const {cards,links} = msg;
    validateMap(cards, links);
    const minX = Math.min(...cards.map(card => card.x));
    const minY = Math.min(...cards.map(card => card.y));
    const origin = figma.viewport.center;
    const nodes = new Map();
    for (const card of cards){
      const shape = figma.createShapeWithText();
      created.push(shape);
      shape.shapeType = "ROUNDED_RECTANGLE";
      shape.resize(220, 72);
      shape.x = origin.x + card.x - minX;
      shape.y = origin.y + card.y - minY;
      shape.name = card.title;
      shape.fills = [{type:"SOLID",color:card.kind === "topic" ? {r:198/255,g:216/255,b:230/255} : {r:1,g:1,b:1}}];
      const stroke = card.kind === "refined" ? {r:249/255,g:114/255,b:121/255} : {r:42/255,g:114/255,b:163/255};
      shape.strokes = [{type:"SOLID",color:stroke}];
      shape.strokeWeight = 2;
      await figma.loadFontAsync(shape.text.fontName);
      if (figma.currentPage.id !== page.id) throw Error("다른 페이지로 이동했어요. 내보낼 페이지에서 다시 실행해 주세요.");
      shape.text.characters = card.title;
      nodes.set(card.id, shape);
    }
    for (const link of links){
      const connector = figma.createConnector();
      created.push(connector);
      connector.connectorStart = {endpointNodeId:nodes.get(link.from).id,magnet:"AUTO"};
      connector.connectorEnd = {endpointNodeId:nodes.get(link.to).id,magnet:"AUTO"};
    }
    page.selection = [...nodes.values()];
    figma.viewport.scrollAndZoomIntoView(created);
    figma.ui.postMessage({type:"result",request:msg.request,ok:true,message:`도형 ${cards.length}개와 연결선 ${links.length}개를 만들었어요.`});
  } catch (error){
    for (const node of created.reverse()) node.remove();
    figma.ui.postMessage({type:"result",request:msg.request,ok:false,message:error.message || "다이어그램을 만들지 못했어요."});
  } finally {
    exporting = false;
  }
}

function validateMap(cards, links){
  if (!Array.isArray(cards) || !cards.length || cards.length > 300 || !Array.isArray(links) || links.length > 600){
    throw Error("한 번에 카드 300개와 연결선 600개까지 내보낼 수 있어요.");
  }
  const ids = new Set();
  for (const card of cards){
    if (!card || typeof card.id !== "string" || ids.has(card.id) ||
      typeof card.title !== "string" || !card.title.trim() || card.title.length > 200 ||
      ![card.x,card.y].every(n => Number.isFinite(n) && Math.abs(n) <= 1000000)){
      throw Error("카드 정보를 확인할 수 없어요. 마인드맵을 다시 열어 주세요.");
    }
    ids.add(card.id);
  }
  if (links.some(link => !link || !ids.has(link.from) || !ids.has(link.to) || link.from === link.to)){
    throw Error("연결선이 가리키는 카드를 찾을 수 없어요.");
  }
}
