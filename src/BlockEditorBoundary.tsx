import { Component, type ReactNode } from 'react';
import { CircleAlert, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
  onFailure: () => void;
}

export class BlockEditorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFailure();
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return <div className="blockly-recovery">
      <p role="alert"><CircleAlert size={16} />积木盒没打开。</p>
      <button type="button" className="btn quiet" onClick={() => window.location.reload()}>
        <RotateCcw size={16} />刷新游戏
      </button>
    </div>;
  }
}
