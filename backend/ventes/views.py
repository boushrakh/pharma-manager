from rest_framework import viewsets
from .models import Vente
from .serializers import VenteSerializer

class VenteViewSet(viewsets.ModelViewSet):
    queryset = Vente.objects.all()
    serializer_class = VenteSerializer

def get_serializer_class(self):
        return VenteSerializer