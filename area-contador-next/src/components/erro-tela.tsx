"use client";

import { Component, type ReactNode } from "react";

type Props = { children: ReactNode; resetKey?: string };
type State = { erro: Error | null };

/**
 * Segura erros de uma tela: em vez de derrubar o sistema inteiro
 * ("a página não pôde ser carregada"), mostra um aviso e deixa o menu
 * funcionando. Ao trocar de tela (resetKey) ele se limpa sozinho.
 */
export class ErroDeTela extends Component<Props, State> {
  state: State = { erro: null };

  static getDerivedStateFromError(erro: Error): State {
    return { erro };
  }

  componentDidUpdate(anterior: Props) {
    if (this.state.erro && anterior.resetKey !== this.props.resetKey) this.setState({ erro: null });
  }

  componentDidCatch(erro: Error) {
    console.error("[tela] erro ao desenhar:", erro);
  }

  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <div className="erro-tela" role="alert">
        <strong>Essa tela não abriu direito</strong>
        <p>O restante do sistema continua funcionando. Tente abrir de novo ou escolha outra opção no menu.</p>
        <button type="button" className="button" onClick={() => this.setState({ erro: null })}>
          Tentar de novo
        </button>
      </div>
    );
  }
}
