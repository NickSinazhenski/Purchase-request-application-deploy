using Application.BusinessLogic.ProductLogic.Dto;
using Application.BusinessLogic.RequestLogic.Dto;
using Infrastructure.Database;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Shared;

namespace Application.BusinessLogic.ProductLogic.UpdateProduct
{
    public class UpdateProductHandler : IRequestHandler<UpdateProductCommand, Result<ProductResDto?>>
    {
        private readonly ILogger<UpdateProductHandler> _logger;
        private readonly AppDbContext _dbContext;

        public UpdateProductHandler(AppDbContext dbContext, ILogger<UpdateProductHandler> logger)
        {
            _logger = logger;
            _dbContext = dbContext;
        }

        public async Task<Result<ProductResDto>> Handle(UpdateProductCommand request, CancellationToken cancellationToken)
        {
            _logger.LogInformation("Updating a Product");
            var product = await _dbContext.Products
                .Include(p => p.RequestType)
                .FirstOrDefaultAsync(x => x.Id == request.dto.Id, cancellationToken);

            if (product == null)
            {
                var err = new Error(404, $"Product with id= {request.dto.Id} not found");
                _logger.LogError(err.ToString());
                return Result<ProductResDto>.Failure(err);
            }

            var requestedTypeIds = request.dto.RequestTypeIds.Distinct().ToList();
            var requestTypes = await _dbContext.RequestTypes
                .Where(rt => requestedTypeIds.Contains(rt.Id))
                .ToListAsync(cancellationToken);

            if (requestedTypeIds.Count == 0 || requestTypes.Count != requestedTypeIds.Count)
            {
                var err = new Error(400, "Select at least one valid request type for this product.");
                _logger.LogError(err.ToString());
                return Result<ProductResDto>.Failure(err);
            }

            product.Name = request.dto.Name;
            product.Description = request.dto.Description;
            product.RequestType = requestTypes;

            _dbContext.Update(product);
            await _dbContext.SaveChangesAsync(cancellationToken);
            _logger.LogInformation("Product updated");

            var data = new ProductResDto
            {
                Id = product.Id,
                Name = product.Name,
                Description = product.Description,
                RequestTypeIds = product.RequestType.Select(rt => rt.Id).ToList()
            };

            return Result<ProductResDto>.Success(data);
        }
    }
}
