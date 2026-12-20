import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild, ViewEncapsulation, signal } from '@angular/core';
import { Editor, type JSONContent } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';

export type RichTextValue = {plain:string; richContent:JSONContent};

export function plainDocument(value:string):JSONContent {
  return {type:'doc',content:value.split(/\r?\n/).map(text=>({type:'paragraph',...(text?{content:[{type:'text',text}]}:{})}))};
}

export function plainText(node:JSONContent):string {
  if(node.type==='text')return node.text??'';
  if(node.type==='hardBreak')return '\n';
  const parts=(node.content??[]).map(plainText);
  if(node.type==='bulletList')return parts.map(part=>'• '+part).join('\n');
  if(node.type==='orderedList')return parts.map((part,index)=>((node.attrs?.['start']??1)+index)+'. '+part).join('\n');
  return parts.join(node.type==='paragraph'||node.type==='heading'?'':'\n');
}

type Command='bold'|'italic'|'underline'|'strike'|'paragraph'|'h2'|'h3'|'bulletList'|'orderedList'|'clear'|'undo'|'redo';

@Component({
  selector:'app-rich-text-editor',
  templateUrl:'./rich-text-editor.component.html',
  styleUrl:'./rich-text-editor.component.css',
  encapsulation:ViewEncapsulation.None,
  changeDetection:ChangeDetectionStrategy.OnPush,
})
export class RichTextEditorComponent implements AfterViewInit,OnChanges,OnDestroy {
  @Input() value='';
  @Input() richContent?:JSONContent|null;
  @Input() label='Page text';
  @Input() compact=false;
  @Input() disabled=false;
  @Input() readOnly=false;
  @Output() valueChange=new EventEmitter<RichTextValue>();
  @ViewChild('editorHost',{static:true}) host!:ElementRef<HTMLDivElement>;
  private editor?:Editor;
  private lastEmitted?:JSONContent;
  private revision=signal(0);

  ngAfterViewInit(){this.createEditor();}
  ngOnDestroy(){this.editor?.destroy();}
  ngOnChanges(changes:SimpleChanges) {
    if(!this.editor)return;
    if(changes['compact']) {this.editor.destroy();this.createEditor();return;}
    if(changes['disabled']||changes['readOnly'])this.editor.setEditable(!this.disabled&&!this.readOnly,false);
    if(changes['value']||changes['richContent']) {
      const document=this.richContent??plainDocument(this.value);
      if((this.richContent===undefined||this.richContent!==this.lastEmitted) && JSON.stringify(document)!==JSON.stringify(this.editor.getJSON())) {
        this.editor.commands.setContent(document,{emitUpdate:false});
      }
    }
    this.revision.update(n=>n+1);
  }

  private createEditor() {
    this.editor=new Editor({
      element:this.host.nativeElement,
      extensions:[StarterKit.configure({
        blockquote:false,code:false,codeBlock:false,horizontalRule:false,link:false,
        heading:this.compact?false:{levels:[1,2,3]},
        bulletList:this.compact?false:{},orderedList:this.compact?false:{},listItem:this.compact?false:{},listKeymap:this.compact?false:{},
      })],
      content:this.richContent??plainDocument(this.value),
      editable:!this.disabled&&!this.readOnly,
      editorProps:{attributes:{role:this.readOnly?'document':'textbox','aria-label':this.label,'aria-multiline':'true','aria-readonly':String(this.readOnly),spellcheck:String(!this.readOnly)}},
      onUpdate:({editor})=>{
        const document=editor.getJSON();
        this.lastEmitted=document;
        this.valueChange.emit({plain:plainText(document).trim(),richContent:document});
      },
      onTransaction:()=>this.revision.update(n=>n+1),
      onSelectionUpdate:()=>this.revision.update(n=>n+1),
    });
    this.revision.update(n=>n+1);
  }

  active(command:Command):boolean {
    this.revision();
    if(command==='h2'||command==='h3')return this.editor?.isActive('heading',{level:command==='h2'?2:3})??false;
    return this.editor?.isActive(command)??false;
  }
  available(command:'undo'|'redo'):boolean {
    this.revision();
    return this.editor?.can()[command]()??false;
  }
  run(command:Command) {
    if(!this.editor||this.disabled||this.readOnly)return;
    const chain=this.editor.chain().focus();
    switch(command){
      case 'paragraph':chain.setParagraph().run();break;
      case 'h2':chain.toggleHeading({level:2}).run();break;
      case 'h3':chain.toggleHeading({level:3}).run();break;
      case 'bold':chain.toggleBold().run();break;
      case 'italic':chain.toggleItalic().run();break;
      case 'underline':chain.toggleUnderline().run();break;
      case 'strike':chain.toggleStrike().run();break;
      case 'bulletList':chain.toggleBulletList().run();break;
      case 'orderedList':chain.toggleOrderedList().run();break;
      case 'clear':chain.unsetAllMarks().clearNodes().run();break;
      case 'undo':chain.undo().run();break;
      case 'redo':chain.redo().run();break;
    }
  }
}
