FROM rust:trixie AS builder

RUN cargo install mdbook --version 0.5.4
RUN cargo install mdbook-callouts --version 0.3.0
RUN cargo install mdbook-embedify --version 0.2.13
RUN cargo install mdbook-linkcheck --version 0.7.7
RUN cargo install mdbook-katex --version 0.10.0
RUN cargo install mdbook-mermaid --version 0.17.1

WORKDIR /md
COPY . .
RUN mdbook build


FROM httpd:2.4.71
COPY --from=builder /md/book /usr/local/apache2/htdocs/mdbook/
