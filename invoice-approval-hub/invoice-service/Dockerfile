FROM python:3.13-bookworm
WORKDIR /usr/app
COPY ./invoice_service/ /usr/app/invoice_service/
RUN curl -fsSL grft.dev/get/gg | sh && dpkg -i gg.deb && rm gg.deb
EXPOSE 80
CMD ["gg", "--modules", "./invoice_service/"]