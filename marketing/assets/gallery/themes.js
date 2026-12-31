const themes = [
  ["phosphor","Phosphor","Pixel digits and a prairie skyline in electric green.","000000","000000","eaffdc","a5ff37","6ddbf8","a9bca2","284523","mono","0"],
  ["gazette","Gazette","Warm newsprint, serif readings and double rules.","eee8da","fffaf0","28241d","8f291d","12516c","5a5143","c8b99c","serif","0"],
  ["sonar","Sonar","Concentric range rings and a teal crosshair dial.","031319","052029","e2fffa","59ffca","71d8ff","a3c9cb","24615d","mono","8"],
  ["blueprint","Blueprint","A fine drafting grid and dashed white panel edges.","092256","10347c","f4f8ff","ffffff","a9efff","c6dafa","759ad8","mono","0"],
  ["amber","Amber CRT","Amber pixel type and horizontal scan lines.","100c05","201608","ffdfa5","ffc259","ffe9b6","e7bc7a","68481d","mono","12"],
  ["alpine","Alpine","Ice-blue shadows, rounded white cards and clean type.","e4eff8","ffffff","132840","0058a0","006667","415f78","b7cfe1","sans","20"],
  ["runway","Runway","Yellow runway stripes and squared instrument panels.","121316","1e2025","fffef2","ffda36","91dfff","c1c6cf","5a5b5c","mono","0"],
  ["nocturne","Nocturne","Black surfaces, fine red lines and muted rose digits.","030001","070102","ffb4af","ff8585","ffa096","d48883","502426","sans","2"],
  ["lagoon","Lagoon","Deep blue waves, curved panels and pill controls.","041632","0a2850","e2faff","5fffe2","9cdeff","afd4ef","23608c","sans","26"],
  ["field","Field Notes","Sage ledger lines and italic forest-green headings.","e7e6cf","faf7e6","1e3928","28552a","81411b","495e40","a7b493","serif","4"],
  ["broadcast","Broadcast","Cobalt title bands and bold white studio lettering.","080f24","141e40","ffffff","ffe982","76dbff","c2cef3","395689","sans","2"],
  ["ink","Mono Ink","Black on white, dotted scales and solid frames.","ffffff","ffffff","101010","000000","202020","333333","171717","mono","0"],
  ["aurora","Aurora","Violet light washes and a luminous lavender dial.","100d25","201637","fbf1ff","dfb3ff","80f9eb","c9b9e8","5f448c","sans","16"],
  ["bauhaus","Bauhaus","Geometric color blocks, heavy type and offset edges.","f1e9d7","fff9ed","18181c","a82b18","103a9a","4e4740","18181c","sans","0"],
  ["copper","Copper","Bronze bevels and a double-rimmed instrument dial.","1c1511","2a201b","fff1dd","ffbd83","91e0e5","e2c3ad","8a6245","serif","6"]
].map(([id,name,description,bg,card,fg,accent,rain,dim,line,font,radius])=>{
 const type={mono:'ui-monospace,"Liberation Mono",monospace',sans:'system-ui,sans-serif',serif:'Georgia,"Liberation Serif",serif'}[font];
 const tokens={'--bg':'#'+bg,'--card':'#'+card,'--light':'#'+fg,'--lime':'#'+accent,'--rain':'#'+rain,'--dim':'#'+dim,'--line':'#'+line,'--font':type,'--round':radius+'px'};
 return {id,name,description,tokens};
});
function styleTheme(element,theme) {
 element.dataset.theme=theme.id;
 for(const [k,v] of Object.entries(theme.tokens))element.style.setProperty(k,v);
}
