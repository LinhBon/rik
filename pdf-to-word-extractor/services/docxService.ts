import { Document, Packer, Paragraph, TextRun, HeadingLevel } from "docx";


export const generateDocx = async (text: string, filename: string) => {
  const lines = text.split('\n');
  const docChildren: Paragraph[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (!line) {
       docChildren.push(new Paragraph({ text: "" }));
       continue;
    }

    // 1. Handle Headings
    if (line.startsWith('#')) {
      const level = line.match(/^#+/)?.[0].length || 0;
      const content = line.replace(/^#+\s*/, '');

      const headingLevel = level === 1 ? HeadingLevel.HEADING_1
        : level === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3;

      docChildren.push(new Paragraph({
        children: [new TextRun({ text: content, font: "Calibri", bold: true, size: level === 1 ? 32 : 28 })],
        heading: headingLevel,
        spacing: { before: 240, after: 120 }
      }));
      continue;
    }

    // 2. Handle Bullet Points
    if (line.startsWith('- ') || line.startsWith('* ')) {
      const content = line.substring(2);
      docChildren.push(new Paragraph({
        children: parseTextFormatting(content),
        bullet: { level: 0 },
        spacing: { after: 120 }
      }));
      continue;
    }

    // 3. Handle Tables (Basic pipe detection)
    // If line starts and ends with |, treat as monospaced/table row approximation
    if (line.startsWith('|') && line.endsWith('|')) {
        const cells = line.split('|').filter(c => c.trim() !== '');
        const cellText = cells.join(' | '); // Flatten for now as simple text, real table parsing is complex
        docChildren.push(new Paragraph({
            children: [new TextRun({ text: cellText, font: "Courier New", size: 20 })],
            spacing: { after: 100 }
        }));
        continue;
    }

    // 4. Handle Standard Paragraphs with Formatting
    docChildren.push(new Paragraph({
      children: parseTextFormatting(line),
      spacing: { after: 200 }
    }));
  }

  const doc = new Document({
    sections: [{
        properties: {},
        children: docChildren,
    }],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

// Helper to parse **bold** text within a string
function parseTextFormatting(text: string): TextRun[] {
  // Regex to split by **bold** markers
  const parts = text.split(/(\*\*.*?\*\*)/g);

  return parts.map(part => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return new TextRun({
        text: part.slice(2, -2),
        bold: true,
        size: 24, // 12pt
        font: "Times New Roman"
      });
    }
    return new TextRun({
      text: part,
      size: 24, // 12pt
      font: "Times New Roman"
    });
  });
}
